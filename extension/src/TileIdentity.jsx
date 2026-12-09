import { SiteIcon } from './SiteIcon.jsx';
import { Icon } from './Icon.jsx';
export function TileIdentity({ record, allowFavicon = true }) {
  if (record.iconMode === 'icon') return <Icon name={record.icon || 'folder'} />;
  if (record.iconMode === 'initials')
    return (
      <span className="site-initial" aria-hidden="true">
        {record.initials || record.title.slice(0, 2).toUpperCase()}
      </span>
    );
  if (!allowFavicon)
    return record.icon ? (
      <Icon name={record.icon} />
    ) : (
      <span className="site-initial" aria-hidden="true">
        {record.title.slice(0, 2).toUpperCase()}
      </span>
    );
  return <SiteIcon url={record.url} title={record.title} fallbackIcon={record.icon} />;
}
