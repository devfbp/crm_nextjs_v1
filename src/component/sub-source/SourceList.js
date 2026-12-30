import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'

export default function List(props) {
    const data = useCachedJson('source');
    //console.log(data);
    return (
        <React.Fragment>            
              <option value={0}>Choose...</option>
              {data.map((item) => (
                <option key={item.source_id} value={item.source_id} selected={props.selected_options==item.source_id ? "selected" : ""}>
                  {item.source_name}
                </option>
              ))}
        </React.Fragment>
    )
}