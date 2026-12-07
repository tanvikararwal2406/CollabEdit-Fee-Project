import * as Y from 'yjs'
import {
  Awareness,
  encodeAwarenessUpdate,
  applyAwarenessUpdate,
  removeAwarenessStates,
} from 'y-protocols/awareness'

/**
 * A small Yjs provider that syncs a document between browser tabs/windows
 * using the BroadcastChannel API. It follows the same idea as y-websocket:
 *   - document updates are broadcast as Yjs binary updates (CRDT merge on arrival)
 *   - awareness (cursors, presence) travels on a separate path
 * It can be swapped for y-websocket later without touching the editor code,
 * because both expose `provider.awareness`.
 *
 * setOnline(false) simulates a network drop: nothing is sent or received.
 * setOnline(true) re-syncs both sides, and the CRDT merges what was typed offline.
 */
export class BroadcastProvider {
  constructor(doc, room) {
    this.doc = doc
    this.awareness = new Awareness(doc)
    this.channel = new BroadcastChannel('collabspace:' + room)
    this.online = true
    this.listeners = new Set()
    this._savedLocalState = null

    this._onDocUpdate = (update, origin) => {
      if (origin !== this) this._send({ t: 'update', u: update })
    }
    this._onAwarenessUpdate = ({ added, updated, removed }, origin) => {
      if (origin === this) return
      const ids = [...added, ...updated, ...removed]
      this._send({ t: 'awareness', u: encodeAwarenessUpdate(this.awareness, ids) })
    }
    this._onMessage = (e) => this._receive(e.data)
    this._onUnload = () => removeAwarenessStates(this.awareness, [doc.clientID], 'unload')

    doc.on('update', this._onDocUpdate)
    this.awareness.on('update', this._onAwarenessUpdate)
    this.channel.addEventListener('message', this._onMessage)
    window.addEventListener('beforeunload', this._onUnload)

    this._hello()
  }

  _send(msg) {
    if (this.online) this.channel.postMessage(msg)
  }

  _hello() {
    // Ask peers for what we are missing, and share what we have.
    this._send({ t: 'hello', sv: Y.encodeStateVector(this.doc) })
    this._send({ t: 'update', u: Y.encodeStateAsUpdate(this.doc) })
    this._sendAllAwareness()
  }

  _sendAllAwareness() {
    const ids = [...this.awareness.getStates().keys()]
    if (ids.length) this._send({ t: 'awareness', u: encodeAwarenessUpdate(this.awareness, ids) })
  }

  _receive(m) {
    if (!this.online) return
    if (m.t === 'hello') {
      this._send({ t: 'update', u: Y.encodeStateAsUpdate(this.doc, m.sv) })
      this._sendAllAwareness()
    } else if (m.t === 'update') {
      Y.applyUpdate(this.doc, m.u, this)
    } else if (m.t === 'awareness') {
      applyAwarenessUpdate(this.awareness, m.u, this)
    }
  }

  setOnline(value) {
    if (value === this.online) return
    if (!value) {
      // Tell peers we left, then go silent.
      this._savedLocalState = this.awareness.getLocalState()
      removeAwarenessStates(this.awareness, [this.doc.clientID], 'offline')
      this.online = false
      const others = [...this.awareness.getStates().keys()].filter((id) => id !== this.doc.clientID)
      removeAwarenessStates(this.awareness, others, this)
    } else {
      this.online = true
      if (this._savedLocalState) this.awareness.setLocalState(this._savedLocalState)
      this._hello()
    }
    this.listeners.forEach((fn) => fn(this.online))
  }

  onStatus(fn) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  destroy() {
    removeAwarenessStates(this.awareness, [this.doc.clientID], 'destroy')
    this.doc.off('update', this._onDocUpdate)
    this.awareness.off('update', this._onAwarenessUpdate)
    this.channel.removeEventListener('message', this._onMessage)
    window.removeEventListener('beforeunload', this._onUnload)
    this.channel.close()
    this.awareness.destroy()
    this.listeners.clear()
  }
}
