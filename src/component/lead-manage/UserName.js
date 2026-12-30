import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'

export default function UserName(props) {
    const data = useCachedJson('user?id=' + props.user_id);
    return data!="" ? (
        <React.Fragment>            
              {data.name}
        </React.Fragment>
    ) : (
        <React.Fragment>
            Loading...
        </React.Fragment>
    )
}