import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'

export default function List(props) {
    let url = 'user?cid=';
    if (props?.cuserid) {
        url += props?.cuserid;
    } 
    if (props?.manger == "gmid") {
        url += "&gmid=1";
    }
    if (props?.manger == "rmid") {
        url += "&rmid=1";
    }
    const data = useCachedJson(url);
    //console.log(data);
    return (
        <React.Fragment>
            {props?.selected_options == "full" ?
                <option value={""}>All</option>
                :
                <option value={0}>Choose...</option>

            }

            {data?.map((item) => (
                <option key={item.user_id} value={item.user_id} selected={props?.selected_options != "full" && props.selected_options == item.user_id ? "selected" : ""}>
                    {item.name}
                </option>
            ))}
        </React.Fragment>
    )
}