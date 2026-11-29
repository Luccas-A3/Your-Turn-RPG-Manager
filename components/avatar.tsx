"use client";

interface UserAvatarProps {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  size?: number;
}

export function UserAvatar({
  name,
  email,
  image,
  size = 34,
}: UserAvatarProps) {
  const label = (name || email || "?").trim();
  const initial = label.charAt(0).toUpperCase() || "?";

  if (image) {
    return (
      <img
        src={image}
        alt={label}
        width={size}
        height={size}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: "50%",
          objectFit: "cover",
          flexShrink: 0,
          border: "1px solid rgba(245, 166, 35, 0.45)",
        }}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: "50%",
        background: "#2a2238",
        border: "1px solid rgba(124, 77, 255, 0.5)",
        color: "#F5A623",
        fontSize: `${Math.max(11, Math.round(size * 0.42))}px`,
        fontWeight: 700,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {initial}
    </span>
  );
}