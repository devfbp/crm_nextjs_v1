import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'
import { FOLLOW_UP, statusStage } from '@/component/utils/lead-status-flow'

const stageOrder = (item) => statusStage(item) ?? 99;

// from_status_id: the lead's saved status. Leave it out to list every status.
// next_statuses: what an RM can choose next, sent by the API with the lead.
// allow_back: for managers, every status except the saved one. Follow Up can be saved
// again, and with allow_same (the lead waits for their permission) every status can.
export default function List(props) {
  const data = useCachedJson('lead-status');
  const savedId = Number(props.from_status_id);
  const next = new Map((props.next_statuses ?? []).filter((item) => item.allowed).map((item) => [item.lead_status_id, item]));
  const options = data
    .filter((item) => {
      if (!savedId) return true;
      if (props.allow_back) return item.lead_status_id !== savedId || savedId === FOLLOW_UP || props.allow_same;
      return next.has(item.lead_status_id);
    })
    .sort((a, b) => stageOrder(a) - stageOrder(b) || a.lead_status_id - b.lead_status_id);
  return (
    <React.Fragment>
      <option value={0}>{props.doptionion+"..." || "Choose..."}</option>
      {options.map((item) => (
        <option key={item.lead_status_id} value={item.lead_status_id}>
          {item.lead_status_name}{next.get(item.lead_status_id)?.permission_need ? ' (needs manager permission)' : ''}
        </option>
      ))}
    </React.Fragment>
  )
}
