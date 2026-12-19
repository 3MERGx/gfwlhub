"use client";

/**
 * Jumps to the help section and flashes it, so the click shows even when the
 * section is already on screen and there's nowhere to scroll.
 */
export default function HelpLink() {
  const flash = () => {
    const tint = "rgba(var(--link), 0.2)";
    document.getElementById("get-help")?.animate(
      [
        { backgroundColor: tint, boxShadow: `0 0 0 10px ${tint}` },
        { backgroundColor: "transparent", boxShadow: "0 0 0 10px transparent" },
      ],
      { duration: 1400, easing: "ease-in" }
    );
  };

  return (
    <a href="#get-help" onClick={flash} className="text-link hover:underline">
      Help
    </a>
  );
}
