import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'

export default function StateList(props) {
    const data = useCachedJson('state');
    //console.log(data);
    return (
        <React.Fragment>            
              <option value={0}>Choose...</option>
              {data.map((item) => (
                <option key={item.state_id} value={item.state_id} selected={props.selected_options==item.state_id ? "selected" : ""}>
                  {item.state_name}
                </option>
              ))}
        </React.Fragment>
    )
}