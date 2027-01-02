import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'
import { FOLLOW_UP, rmNextStatusIds, statusStage } from '@/component/utils/lead-status-flow'

const stageOrder = (item) => statusStage(item) ?? 99;

// from_status_id: the lead's saved status. When given, only the steps an RM can
// take next are listed, or with allow_back every status except the saved one (but
// Follow Up can be saved again). Leave it out to list every status.
// follow_up_repeats: how many times RMs have saved this lead as Follow Up again.
export default function List(props) {
  const data = useCachedJson('lead-status');
  const savedId = Number(props.from_status_id);
  const saved = data.find((item) => item.lead_status_id === savedId);
  const nextIds = rmNextStatusIds(saved, props.follow_up_repeats);
  const options = data
    .filter((item) => {
      if (!savedId) return true;
      if (props.allow_back) return item.lead_status_id !== savedId || savedId === FOLLOW_UP;
      return nextIds.includes(item.lead_status_id);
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
