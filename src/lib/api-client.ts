const ADVICE_API_URL = "https://api.adviceslip.com/advice";
const FALLBACK_ADVICE =
    "Great job finishing every task! Take a short break and celebrate your progress.";

export async function fetchAdviceFromExternalApi(): Promise<string> {
    try {
        const response = await fetch(ADVICE_API_URL, {
            method: "GET",
            cache: "no-store",
        });

        if (!response.ok) {
            return FALLBACK_ADVICE;
        }

        const data = await response.json();
        const advice = data?.slip?.advice;

        if (typeof advice === "string" && advice.trim().length > 0) {
            return advice.trim();
        }

        return FALLBACK_ADVICE;
    } catch (error) {
        console.error("Failed to fetch advice from external API:", error);
        return FALLBACK_ADVICE;
    }
}