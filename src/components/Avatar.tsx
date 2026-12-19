import { colorForHandle, initials } from "../utils/format";

interface AvatarProps {
  handle: string;
  size?: number;
}

/** Decorative: the handle is always rendered as text beside it. */
export function Avatar({ handle, size = 40 }: AvatarProps) {
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36), background: colorForHandle(handle) }}
    >
      {initials(handle)}
    </span>
  );
}
