type UserAvatarProps = {
  userId: string;
  name: string;
  hasPhoto: boolean;
  className?: string;
};

export default function UserAvatar({ userId, name, hasPhoto, className = "" }: UserAvatarProps) {
  const initials = name.split(" ").filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "?";
  return <span className={`avatar user-avatar ${className}`} aria-hidden="true">
    {hasPhoto ? <img className="portal-avatar-image" src={`/api/profile/avatar?userId=${encodeURIComponent(userId)}`} alt="" /> : initials}
  </span>;
}
