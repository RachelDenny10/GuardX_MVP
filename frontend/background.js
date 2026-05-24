// background.js - This script lives in the background and handles network requests

const API_URL = "http://127.0.0.1:5000/predict"; // CRITICAL: Person 2's server address

// Listen for the message sent by content.js after it scraped the data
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
        .then(response => response.json()) // Get the JSON response from Person 2
        .then(data => {
            // Send the final result (including the trust_score) back to popup.js
            chrome.runtime.sendMessage({
                action: "scan_result",
                result: data
            });
        })
        .catch(error => {
            console.error("GuardX API Error:", error);
            // Handle the error if the server is offline
            chrome.runtime.sendMessage({
                action: "scan_result",
                result: { status: "error", message: "API server offline. Check Person 2's terminal." }
            });
        });
        return true; // Keeps the messaging channel open for the asynchronous fetch
    }
});