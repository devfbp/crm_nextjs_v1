import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'
import { canMoveStatus, statusStage } from '@/component/utils/lead-status-flow'

const stageOrder = (item) => statusStage(item) ?? 99;

// from_status_id: the lead's saved status. When given, only the statuses after it
// are listed, or with allow_back every status except that one. Follow Up is also
// listed when it is the saved status. Leave it out to list every status.
export default function List(props) {
  const data = useCachedJson('lead-status');
  const from = props.from_status_id
    ? data.find((item) => item.lead_status_id === Number(props.from_status_id))
    : null;
  const options = data
    .filter((item) => {
      if (!from) return true;
      if (props.allow_back && item.lead_status_id !== from.lead_status_id) return true;
      return canMoveStatus(from, item);
    })
    .sort((a, b) => stageOrder(a) - stageOrder(b) || a.lead_status_id - b.lead_status_id);
  return (
    <React.Fragment>
      <option value={0}>{props.doptionion+"..." || "Choose..."}</option>
      {options.map((item) => (
        <option key={item.lead_status_id} value={item.lead_status_id}>
          {item.lead_status_name}
        </option>
      ))}
    </React.Fragment>
  )
}
