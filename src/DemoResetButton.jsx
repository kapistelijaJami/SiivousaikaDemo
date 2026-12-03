import { useState } from "react";

export default function DemoResetButton({ onReset, className = "" }) {
  const [resetting, setResetting] = useState(false);

  async function handleReset() {
    if (
      !window.confirm(
        "Palautetaanko demo alkuperäiseen tilaan? Kaikki muutokset poistetaan.",
      )
    ) {
      return;
    }

    setResetting(true);
    try {
      const res = await fetch("/api/demo-reset", {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Demon palauttaminen epäonnistui.");
      }
      onReset?.();
      window.alert("Demo palautettu alkuperäiseen tilaan.");
    } catch (error) {
      window.alert(error.message || "Demon palauttaminen epäonnistui.");
    } finally {
      setResetting(false);
    }
  }

  return (
    <button
      type="button"
      className={`btn btn-outline demo-reset-button ${className}`}
      onClick={handleReset}
      disabled={resetting}
    >
      {resetting ? "Palautetaan alkutilaan..." : "Palauta demo alkutilaan"}
    </button>
  );
}
