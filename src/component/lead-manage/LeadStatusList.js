import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'

export default function List(props) {
    const data = useCachedJson('lead-status');
    //console.log(data);
    return (
        <React.Fragment>            
              <option value={0}>{props.doptionion || "Choose..."}</option>
              {data.map((item) => (
                <option key={item.lead_status_id} value={item.lead_status_id} selected={props.selected_options==item.lead_status_id ? "selected" : ""}>
                  {item.lead_status_name}
                </option>
              ))}
        </React.Fragment>
    )
}