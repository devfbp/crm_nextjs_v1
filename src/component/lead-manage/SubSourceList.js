import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'

export default function List(props) {
    const data = useCachedJson('sub-source?source_id=' + props.source_id);
    //console.log(data);
    return (
        <React.Fragment>            
              <option value={0}>Choose...</option>
              {data.map((item) => (
                <option key={item.sub_source_id} value={item.sub_source_id} selected={props.selected_options==item.sub_source_id ? "selected" : ""}>
                  {item.sub_source_name}
                </option>
              ))}
        </React.Fragment>
    )
}