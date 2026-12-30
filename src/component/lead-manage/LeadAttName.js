import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'

export function statusName(props) {
    const data = useCachedJson('lead-status?status_id=' + props.status_id);
    //console.log(data);
    return data.length > 0 ? (
        <React.Fragment>            
              {data[0].lead_status_name }
        </React.Fragment>
    ) : (
        <React.Fragment>
            Loading...
        </React.Fragment>
    )
}