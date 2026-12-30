import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'

export default function ManagerName(props) {
    const data = useCachedJson('user?id=' + props.user_id);
    //console.log(data);
    return data.name ? (
        <React.Fragment>
            <div title={data.name}>            
              {data.name.length > 10 ? data.name.substring(0, 10) + "..." : data.name}
            </div>
        </React.Fragment>
    ) : (
        <React.Fragment>
            Loading...
        </React.Fragment>
    )
}