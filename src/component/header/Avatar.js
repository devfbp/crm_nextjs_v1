import React from "react";

const Avatar = ({ name, size = "140" }) => {
  const px = Number(size);
  const avatarStyle = {
    width: px,
    height: px,
    borderRadius: "50%",
    backgroundColor: "var(--app-primary)",
    color: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: Math.round(px * 0.43),
    fontWeight: 600,
  };

  return <div style={avatarStyle}>{name ? name.charAt(0).toUpperCase() : "?"}</div>;
};

export default Avatar;
