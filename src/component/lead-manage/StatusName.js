import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'

export default function StatusName(props) {
    const data = useCachedJson('lead-status?lead_status_id=' + props.status_id);
    //console.log(data);
    return data.length > 0 ? (
        <React.Fragment>            
              {/* {data[0].lead_status_name} */}
              <span className={`badge text-${data[0].label_color || 'secondary'}  text-base`}>{data[0].lead_status_name}</span>
        </React.Fragment>
    ) : (
        <React.Fragment>
            Loading...
        </React.Fragment>
    )
}