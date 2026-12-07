import { useCallback, useEffect, useMemo, useState } from 'react'
import * as Y from 'yjs'
import { IndexeddbPersistence } from 'y-indexeddb'
import { BroadcastProvider } from '../lib/BroadcastProvider'

export const DOC_ID = 'collabspace-demo-doc'

/**
 * Creates the Yjs document, local persistence (IndexedDB) and the sync provider.
 * Everything is torn down when the component unmounts / user changes.
 */
export function useCollab(user) {
  const [ctx, setCtx] = useState(null)

  useEffect(() => {
    const doc = new Y.Doc()
    const idb = new IndexeddbPersistence(DOC_ID, doc)
    const provider = new BroadcastProvider(doc, DOC_ID)
    provider.awareness.setLocalStateField('member', {
      id: user.id,
      name: user.name,
      color: user.color,
      role: user.role,
    })

    let alive = true
    idb.whenSynced.then(() => {
      if (alive) setCtx({ doc, provider })
    })

    return () => {
      alive = false
      provider.destroy()
      idb.destroy()
      doc.destroy()
      setCtx(null)
    }
  }, [user.id]) // eslint-disable-line react-hooks/exhaustive-deps

  return ctx
}

const dedupe = (list) => {
  const m = new Map()
  list.forEach((x) => m.set(x.id, x))
  return [...m.values()]
}

/** Shared (CRDT) list: comments, versions, activity, decisions all live in the Yjs doc. */
export function useYArray(doc, name) {
  const arr = useMemo(() => doc.getArray(name), [doc, name])
  const [items, setItems] = useState(() => dedupe(arr.toArray()))

  useEffect(() => {
    const sync = () => setItems(dedupe(arr.toArray()))
    sync()
    arr.observe(sync)
    return () => arr.unobserve(sync)
  }, [arr])

  const push = useCallback((item) => arr.push([item]), [arr])
  const update = useCallback(
    (id, patch) => {
      doc.transact(() => {
        const i = arr.toArray().findIndex((x) => x.id === id)
        if (i < 0) return
        const cur = arr.get(i)
        arr.delete(i, 1)
        arr.insert(i, [{ ...cur, ...patch }])
      })
    },
    [arr, doc],
  )
  const api = useMemo(() => ({ push, update }), [push, update]) // stable identity
  return [items, api]
}

export function useYMap(doc, name) {
  const map = useMemo(() => doc.getMap(name), [doc, name])
  const [obj, setObj] = useState(() => map.toJSON())
  useEffect(() => {
    const sync = () => setObj(map.toJSON())
    sync()
    map.observe(sync)
    return () => map.unobserve(sync)
  }, [map])
  return [obj, map]
}

/** Who is online right now (from Yjs awareness, NOT from document state). */
export function usePresence(awareness) {
  const [people, setPeople] = useState([])
  useEffect(() => {
    const sync = () => {
      const seen = new Map()
      awareness.getStates().forEach((state, clientId) => {
        if (state.member) seen.set(state.member.id, { ...state.member, clientId, self: clientId === awareness.clientID })
      })
      setPeople([...seen.values()])
    }
    sync()
    awareness.on('change', sync)
    return () => awareness.off('change', sync)
  }, [awareness])
  return people
}

export function useOnline(provider) {
  const [online, setOnline] = useState(provider.online)
  useEffect(() => provider.onStatus(setOnline), [provider])
  return online
}
