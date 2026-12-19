// Each supervisor thread runs one synchronous, sandboxed offline adapter.
import { parentPort, workerData } from 'node:worker_threads'
import { askWriter } from '../slice.mjs'

const {tree,ticket,writer,remaining}=workerData
parentPort.postMessage(askWriter({tree,ticket,options:{writer,worker:{profile:'linux-offline'}}},remaining))
