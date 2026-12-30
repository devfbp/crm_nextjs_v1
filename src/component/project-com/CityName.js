import { useCachedJson } from '@/component/utils/api-cache'

// Finds the name in the full list, so a page with many rows makes one request, not one per name
export default function CityName({ city_id }) {
    const list = useCachedJson('city', null);
    if (!list) return <>Loading...</>;
    return <>{list.find((item) => item.city_id === city_id)?.city_name ?? '–'}</>;
}
