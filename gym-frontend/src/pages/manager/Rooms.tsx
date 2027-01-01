import { useState, type FormEvent } from 'react'
import { api } from '../../api'
import Icon from '../../components/Icon'
import { Badge, Button, Card, CardHead, Field, FormError, Modal, Status, TableWrap, inputClass } from '../../components/ui'
import { when } from '../../format'
import { useApi } from '../../hooks'
import type { CompareData, EquipmentRow, RoomRow, UsageData } from '../../types/api'

type ModalState =
  | { kind: 'room'; item: RoomRow | null }
  | { kind: 'equipment'; item: EquipmentRow | null; roomId: number }
  | null

export default function ManagerRooms() {
  const rooms = useApi<RoomRow[]>('/api/manager/rooms')
  const usage = useApi<UsageData>('/api/manager/room-usage')
  const [modal, setModal] = useState<ModalState>(null)
  const [minCapacity, setMinCapacity] = useState('')
  const [repairOnly, setRepairOnly] = useState(false)

  async function removeRoom(r: RoomRow) {
    if (!confirm(`Delete room "${r.Room_Name}" with its equipment? Rooms that already have recorded visits cannot be deleted.`)) return
    try {
      await api.del(`/api/manager/rooms/${r.Room_ID}`)
      rooms.reload()
      usage.reload()
    } catch (e) {
      alert((e as Error).message)
    }
  }

  async function removeEquipment(e: EquipmentRow) {
    if (!confirm(`Delete "${e.Equipment_Name}"?`)) return
    try {
      await api.del(`/api/manager/equipment/${e.Equipment_ID}`)
      rooms.reload()
    } catch (err) {
      alert((err as Error).message)
    }
  }

  const visible = (rooms.data ?? [])
    .filter((r) => !minCapacity || r.Capacity >= Number(minCapacity))
    .map((r) => ({ ...r, equipment: repairOnly ? r.equipment.filter((e) => e.Maintenance_Status === 'Under Repair') : r.equipment }))
    .filter((r) => !repairOnly || r.equipment.length > 0)

  const done = () => {
    setModal(null)
    rooms.reload()
  }

  return (
    <div className="page">
      <div className="toolbar">
        <input className="input pill" style={{ width: 150 }} type="number" min={0} value={minCapacity} onChange={(e) => setMinCapacity(e.target.value)} placeholder="Min capacity" />
        <Button variant={repairOnly ? 'primary' : 'ghost'} small onClick={() => setRepairOnly(!repairOnly)}>
          <Icon name="wrench" size={14} /> Equipment under repair
        </Button>
        <span className="grow" />
        <Button onClick={() => setModal({ kind: 'room', item: null })}><Icon name="plus" size={15} /> Add room</Button>
      </div>
      <Status loading={rooms.loading && !rooms.data} error={rooms.error} />

      <div className="split">
        <div className="room-grid">
          {visible.map((r) => (
            <div key={r.Room_ID} className="room-card">
              <div className="row-between">
                <div>
                  <h3>{r.Room_Name}</h3>
                  <small className="muted">Capacity {r.Capacity}</small>
                </div>
                <div className="eq-actions">
                  <Button variant="ghost" small onClick={() => setModal({ kind: 'equipment', item: null, roomId: r.Room_ID })}>+ Equipment</Button>
                  <button className="icon-btn" aria-label="Edit room" onClick={() => setModal({ kind: 'room', item: r })}><Icon name="edit" size={14} /></button>
                  <button className="icon-btn" aria-label="Delete room" onClick={() => removeRoom(r)}><Icon name="trash" size={14} /></button>
                </div>
              </div>
              {r.equipment.length > 0 ? (
                <ul>
                  {r.equipment.map((e) => (
                    <li key={e.Equipment_ID}>
                      <span><b>{e.Equipment_Name}</b> <span className="muted">({e.Category})</span></span>
                      <span className="eq-actions">
                        <Badge tone={e.Maintenance_Status === 'Under Repair' ? 'red' : 'green'}>{e.Maintenance_Status}</Badge>
                        <button className="icon-btn" aria-label="Edit equipment" onClick={() => setModal({ kind: 'equipment', item: e, roomId: e.Room_ID })}><Icon name="edit" size={13} /></button>
                        <button className="icon-btn" aria-label="Delete equipment" onClick={() => removeEquipment(e)}><Icon name="trash" size={13} /></button>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted small" style={{ marginTop: 8 }}>No equipment</p>
              )}
            </div>
          ))}
          {rooms.data && visible.length === 0 && <p className="muted">No rooms match.</p>}
        </div>

        <div className="col">
          <Status loading={usage.loading && !usage.data} error={usage.error} />
          {usage.data && (
            <>
              <Card>
                <CardHead icon="award" title="Members who used every room" />
                {usage.data.used_every_room.length === 0 ? (
                  <p className="muted">Nobody yet</p>
                ) : (
                  <div className="chips">
                    {usage.data.used_every_room.map((m) => (<Badge key={m.Member_ID} tone="purple">{m.First_Name} {m.Last_Name}</Badge>))}
                  </div>
                )}
              </Card>
              <CompareCard rooms={rooms.data ?? []} />
              <div className="title-sm" style={{ marginBottom: 0 }}><Icon name="clock" size={17} /> Room usage</div>
              <TableWrap>
                <thead><tr><th>When</th><th>Room</th><th>Member</th></tr></thead>
                <tbody>
                  {usage.data.log.map((l) => (
                    <tr key={l.Access_ID}><td>{when(l.Access_DateTime)}</td><td>{l.Room_Name}</td><td>{l.Member_Name}</td></tr>
                  ))}
                  {usage.data.log.length === 0 && <tr><td colSpan={3} className="empty">No room visits yet</td></tr>}
                </tbody>
              </TableWrap>
            </>
          )}
        </div>
      </div>

      {modal?.kind === 'room' && <RoomModal item={modal.item} onClose={() => setModal(null)} onSaved={done} />}
      {modal?.kind === 'equipment' && <EquipmentModal item={modal.item} roomId={modal.roomId} rooms={rooms.data ?? []} onClose={() => setModal(null)} onSaved={done} />}
    </div>
  )
}

function CompareCard({ rooms }: { rooms: RoomRow[] }) {
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [result, setResult] = useState<CompareData | null>(null)
  const [error, setError] = useState('')

  async function compare() {
    setError('')
    try {
      setResult(await api.get<CompareData>(`/api/manager/room-usage/compare?room_a=${a}&room_b=${b}`))
    } catch (e) {
      setResult(null)
      setError((e as Error).message)
    }
  }

  const names = (list: CompareData['either']) => (list.length ? list.map((m) => `${m.First_Name} ${m.Last_Name}`).join(', ') : 'Nobody')

  return (
    <Card>
      <CardHead icon="layers" title="Compare two rooms" />
      <div className="toolbar">
        <select className={inputClass} style={{ width: 150 }} value={a} onChange={(e) => setA(e.target.value)}>
          <option value="">Room A</option>
          {rooms.map((r) => (<option key={r.Room_ID} value={r.Room_ID}>{r.Room_Name}</option>))}
        </select>
        <select className={inputClass} style={{ width: 150 }} value={b} onChange={(e) => setB(e.target.value)}>
          <option value="">Room B</option>
          {rooms.map((r) => (<option key={r.Room_ID} value={r.Room_ID}>{r.Room_Name}</option>))}
        </select>
        <Button small disabled={!a || !b} onClick={compare}>Compare</Button>
      </div>
      <FormError error={error} />
      {result && (
        <div style={{ marginTop: 8, display: 'grid', gap: 4 }}>
          <p><span className="muted">Used either room: </span>{names(result.either)}</p>
          <p><span className="muted">Used both rooms: </span>{names(result.both)}</p>
        </div>
      )}
    </Card>
  )
}

function RoomModal({ item, onClose, onSaved }: { item: RoomRow | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ room_name: item?.Room_Name ?? '', capacity: item?.Capacity ?? 10 })
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      if (item) await api.put(`/api/manager/rooms/${item.Room_ID}`, f)
      else await api.post('/api/manager/rooms', f)
      onSaved()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <Modal title={item ? 'Edit room' : 'New room'} onClose={onClose}>
      <form onSubmit={submit} className="form">
        <Field label="Room name">
          <input className={inputClass} required value={f.room_name} onChange={(e) => setF({ ...f, room_name: e.target.value })} />
        </Field>
        <Field label="Capacity">
          <input className={inputClass} type="number" min={1} required value={f.capacity} onChange={(e) => setF({ ...f, capacity: Number(e.target.value) })} />
        </Field>
        <FormError error={error} />
        <div className="form-actions">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit">Save</Button>
        </div>
      </form>
    </Modal>
  )
}

function EquipmentModal({ item, roomId, rooms, onClose, onSaved }: { item: EquipmentRow | null; roomId: number; rooms: RoomRow[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    equipment_name: item?.Equipment_Name ?? '',
    category: item?.Category ?? '',
    maintenance_status: item?.Maintenance_Status ?? 'Operational',
    room_id: roomId,
  })
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      if (item) await api.put(`/api/manager/equipment/${item.Equipment_ID}`, f)
      else await api.post('/api/manager/equipment', f)
      onSaved()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <Modal title={item ? 'Edit equipment' : 'New equipment'} onClose={onClose}>
      <form onSubmit={submit} className="form cols-2">
        <Field label="Name">
          <input className={inputClass} required value={f.equipment_name} onChange={(e) => setF({ ...f, equipment_name: e.target.value })} />
        </Field>
        <Field label="Category">
          <input className={inputClass} required placeholder="Cardio, Strength…" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} />
        </Field>
        <Field label="Status">
          <select className={inputClass} value={f.maintenance_status} onChange={(e) => setF({ ...f, maintenance_status: e.target.value })}>
            <option>Operational</option>
            <option>Under Repair</option>
          </select>
        </Field>
        <Field label="Room">
          <select className={inputClass} value={f.room_id} onChange={(e) => setF({ ...f, room_id: Number(e.target.value) })}>
            {rooms.map((r) => (<option key={r.Room_ID} value={r.Room_ID}>{r.Room_Name}</option>))}
          </select>
        </Field>
        <div className="span-2 form">
          <FormError error={error} />
          <div className="form-actions">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
