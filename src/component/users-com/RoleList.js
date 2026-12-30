import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'

export default function StateList(props) {
    const data = useCachedJson('role');
    //console.log(data);
    return (
        <React.Fragment>
            {props?.selected_options == "full" ?
                <option value={""}>All</option>
                :
                <option value={0}>Choose...</option>
            }

            {data.map((item) => (
                <option key={item.role_id} value={item.role_id} selected={props?.selected_options != "full" && props.selected_options == item.role_id ? "selected" : ""}>
                    {item.role_name}
                </option>
            ))}
        </React.Fragment>
    )
}