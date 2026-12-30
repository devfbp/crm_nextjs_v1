import React from 'react'
import { useCachedJson } from '@/component/utils/api-cache'

export default function ProjectName(props) {
    const data = useCachedJson('project?project_id=' + props.project_id);
    //console.log(data);
    return data.length > 0 ? (
        <React.Fragment>            
              {data[0].project_name}
        </React.Fragment>
    ) : (
        <React.Fragment>
            Loading...
        </React.Fragment>
    )
}