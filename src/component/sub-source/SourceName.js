import { useCachedJson } from '@/component/utils/api-cache'

// Finds the name in the full list, so a page with many rows makes one request, not one per name
export default function SourceName({ source_id }) {
    const list = useCachedJson('source', null);
    if (!list) return <>Loading...</>;
    return <>{list.find((item) => item.source_id === source_id)?.source_name ?? '–'}</>;
}
