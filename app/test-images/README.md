# Test Images for ScamLens Gemini AI

Place 3 test images in this directory:

## 1. Scam Screenshot (`scam-screenshot.jpg` or `.png`)
- A real-looking scam message screenshot
- Should contain typical scam indicators: urgent language, request for money/bitcoin/gift cards, suspicious links
- Example scenarios: "Hi Mum new number" scam, fake police/bank officer, prize scam
- The image should look like a mobile phone screenshot or email

## 2. Safe Bank Alert (`bank-alert.jpg` or `.png`)
- A genuine-looking bank alert with NO payment requests or links
- Should match the "Genuine Bank Alert" demo example description:
  > "A real bank alert about a card payment, with no links and no request to move money."
- Should show a legitimate bank notification about a card payment only
- No urgent calls-to-action, no "click here" links, no requests to transfer money

## 3. Random Photo (`random-photo.jpg` or `.png`)
- A regular, non-scam photo
- Can be anything: nature, people, objects, etc.
- Should not contain any scam-related text or indicators
- Purpose: baseline test to ensure the AI doesn't falsely flag random images

## Image Requirements
- Format: JPG or PNG
- Size: Under 10MB recommended
- Should be representative of what users might upload for scam analysis
- Place all 3 files in the `app/test-images/` directory

## Usage
These images can be used to test the Gemini AI integration for scam detection. The app should be able to:
- Accept image uploads
- Send them to Gemini Flash for analysis
- Return scam/safe classification with risk score