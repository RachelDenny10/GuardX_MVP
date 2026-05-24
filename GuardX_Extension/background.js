// background.js - Service Worker (API Client/Internet Translator)
const API_URL = "http://127.0.0.1:5000/predict"; // CRITICAL: Target address for Person 2's API

// Listen for the "content_fetched" message from the content script (Step 11)
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "content_fetched") {
        
        // Use the 'fetch' command to send the data to the external Python API
        fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                text: request.text,
                urls: request.urls 
            })
        })
        .then(response => response.json()) // Parse the JSON response from the API
        .then(data => {
            // Send the final result (including the trust_score) back to popup.js (Step 13)
            chrome.runtime.sendMessage({
                action: "scan_result",
                result: data
            });
        })
        .catch(error => {
            console.error("GuardX API Error:", error);
            // Handle error gracefully if the server is offline
            chrome.runtime.sendMessage({
                action: "scan_result",
                result: { status: "error", message: "API server offline or connection failed." }
            });
        });
        // Important: Return true to signal that you will respond asynchronously
        return true; 
    }
});