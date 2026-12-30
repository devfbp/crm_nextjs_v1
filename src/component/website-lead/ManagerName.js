import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'

export default function StateList(props) {
    const data = useCachedJson('user?id=' + props.role_id);
    //console.log(data);
    return data.length > 0 ? (
        <React.Fragment>            
              {data[0].role_name}
        </React.Fragment>
    ) : (
        <React.Fragment>
            Loading...
        </React.Fragment>
    )
}