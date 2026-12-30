import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'

export default function List(props) {
    const data = useCachedJson('user');
    //console.log(data);
    return (
        <React.Fragment>            
              <option value={0}>Choose...</option>
              {data.map((item) => (
                <option key={item.user_id} value={item.user_id} selected={props.selected_options==item.user_id ? "selected" : ""}>
                  {item.name}
                </option>
              ))}
        </React.Fragment>
    )
}