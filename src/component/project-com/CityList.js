import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'

export default function StateList(props) {
    const data = useCachedJson('city');
    //console.log(data);
    return (
        <React.Fragment>            
              <option value={0}>Choose...</option>
              {data?.map((item) => (
                <option key={item.city_id} value={item.city_id} selected={props.selected_options==item.city_id ? "selected" : ""}>
                  {item.city_name}
                </option>
              ))}
        </React.Fragment>
    )
}