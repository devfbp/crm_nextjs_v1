import { useCachedJson } from '@/component/utils/api-cache'

// Finds the name in the full list, so a page with many rows makes one request, not one per name
export default function StateName({ state_id }) {
    const list = useCachedJson('state', null);
    if (!list) return <>Loading...</>;
    return <>{list.find((item) => item.state_id === state_id)?.state_name ?? '–'}</>;
}
