import { lstatSync } from 'node:fs'

// Trusted supervisor inputs only. The snapshot must be a fresh directory of
// allowlisted regular files. Never pass a repository or a supervisor home.
const absolute=path=>typeof path==='string' && path.startsWith('/') &&
  !path.includes('\0') && path.slice(1).split('/').every(p=>p && p!=='.' && p!=='..')
const local=path=>typeof path==='string' && path.split('/').every(p=>/^[\w*][\w.*-]*$/.test(p))

export function workerPlan({node,script,cwd,args=[],ms,mode},
  {platform=process.platform,stat=lstatSync}={}) {
  const check=mode==='check'
  const external=absolute(script)
  if(platform!=='linux' || (!check && mode!=='writer') ||
    !Number.isSafeInteger(ms) || ms<1 || ms>3600000 ||
    !absolute(node) || !stat(node).isFile() || !absolute(cwd) ||
    (check && !stat(cwd).isDirectory()) ||
    !(external ? stat(script).isFile() : check && local(script)) ||
    JSON.stringify(args)!==JSON.stringify(check?['--test','--test-reporter=tap']:[]))
    throw Error('unsupported isolated worker input')

  const seconds=Math.ceil(ms/1000)
  const target=check?'/task/check.mjs':'/task/writer.mjs'
  // Run prlimit outside bwrap so no host executable directory is needed inside.
  // This profile targets unprivileged bwrap on merged-/usr Linux with Node 24.
  const argv=[
    '--core=0:0','--nofile=128:128','--nproc=128:128','--fsize=8388608:8388608',
    '--data=536870912:536870912','--cpu='+seconds+':'+seconds,
    '--','/usr/bin/bwrap','--die-with-parent','--new-session','--unshare-all',
    '--unshare-user','--unshare-net','--disable-userns','--cap-drop','ALL',
    '--clearenv','--setenv','HOME','/tmp','--setenv','TMPDIR','/tmp',
    '--ro-bind','/usr/lib','/usr/lib','--symlink','usr/lib','/lib',
    '--ro-bind-try','/usr/lib64','/usr/lib64','--symlink','usr/lib64','/lib64',
    '--ro-bind',node,'/runtime/node','--proc','/proc','--dev','/dev',
    '--size','16777216','--tmpfs','/tmp'
  ]
  if(check) argv.push('--ro-bind',cwd,'/work','--setenv','LEAN_WORKTREE','/work')
  if(external) argv.push('--ro-bind',script,target)
  argv.push('--chdir',check?'/work':'/task','--remount-ro','/','--',
    // Node 24's JIT code reservation exceeds the data limit before user code runs.
    '/runtime/node','--jitless','--max-old-space-size=256',...args,'--',external?target:script)
  return {command:'/usr/bin/prlimit',args:argv,env:{}}
}
