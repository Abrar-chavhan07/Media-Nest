export default function Avatar({ user, size = 'md', className = '' }) {
  const initials = (user?.name || user?.username || '?').slice(0, 1).toUpperCase();
  return user?.avatar?.url
    ? <img className={`avatar avatar-${size} ${className}`} src={user.avatar.url} alt={`${user.name || user.username}'s avatar`} />
    : <div className={`avatar avatar-fallback avatar-${size} ${className}`} aria-label={user?.name || 'User'}>{initials}</div>;
}
