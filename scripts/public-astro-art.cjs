const rashis = [
  [
    "Aries",
    "Mesh",
    "मेष",
    "Ram",
    "मेढ़ा",
    "Fire",
    "अग्नि",
    "Mars",
    "मंगल",
    "The ram suggests initiative and the courage to take a first step.",
    "मेढ़े का प्रतीक पहल और पहला कदम उठाने के साहस को दर्शाता है।",
    "M18 24c-7-6-13-2-13 4 0 5 6 7 9 3m16-7c7-6 13-2 13 4 0 5-6 7-9 3M14 21l4 17 6 5 6-5 4-17m-15 9h1m8 0h1"
  ],
  [
    "Taurus",
    "Vrishabh",
    "वृषभ",
    "Bull",
    "बैल",
    "Earth",
    "पृथ्वी",
    "Venus",
    "शुक्र",
    "The bull evokes steadiness, patience and tending to what has value.",
    "बैल स्थिरता, धैर्य और मूल्यवान चीज़ों की देखभाल का प्रतीक है।",
    "M15 20C7 21 5 15 6 9c4 5 8 7 13 7h10c5 0 9-2 13-7 1 6-1 12-9 11m-18 0 2 15 7 6 7-6 2-15m-12 13h6m-8-7h1m8 0h1"
  ],
  [
    "Gemini",
    "Mithun",
    "मिथुन",
    "Twins",
    "जुड़वाँ",
    "Air",
    "वायु",
    "Mercury",
    "बुध",
    "The twins evoke conversation, curiosity and seeing a subject from two sides.",
    "जुड़वाँ संवाद, जिज्ञासा और किसी विषय को दो दृष्टिकोणों से देखने का प्रतीक हैं।",
    "M13 15a5 5 0 1 1 10 0 5 5 0 1 1-10 0m12 0a5 5 0 1 1 10 0 5 5 0 1 1-10 0M9 37v-7l6-6h6l5 6v7m0-13h7l6 6v7M6 39h36"
  ],
  [
    "Cancer",
    "Karka",
    "कर्क",
    "Crab",
    "केकड़ा",
    "Water",
    "जल",
    "Moon",
    "चंद्र",
    "The crab’s shell suggests shelter, care and the ties that make a place feel like home.",
    "केकड़े का कवच सुरक्षा, देखभाल और घर जैसा अपनापन देने वाले रिश्तों का संकेत है।",
    "M13 25q1-8 11-8t11 8v7q-11 7-22 0zm2-5-5-4-5 2-1-7 6 2 4 4m19 3 5-4 5 2 1-7-6 2-4 4M12 28l-7 1-2 5m10-1-5 4-1 4m29-13 7 1 2 5m-10-1 5 4 1 4"
  ],
  [
    "Leo",
    "Simha",
    "सिंह",
    "Lion",
    "सिंह",
    "Fire",
    "अग्नि",
    "Sun",
    "सूर्य",
    "The lion evokes warmth, self-expression and the responsibility that comes with visibility.",
    "सिंह आत्म-अभिव्यक्ति, उदारता और प्रमुख भूमिका के साथ आने वाली ज़िम्मेदारी का प्रतीक है।",
    "M24 5l5 4 7-1 2 6 6 4-3 6 2 6-6 4-2 6-7-1-4 4-4-4-7 1-2-6-6-4 2-6-3-6 6-4 2-6 7 1zM15 18l5 2m13-2-5 2m-9 8 5-3 5 3-5 3zm5 3v4"
  ],
  [
    "Virgo",
    "Kanya",
    "कन्या",
    "Maiden",
    "कन्या",
    "Earth",
    "पृथ्वी",
    "Mercury",
    "बुध",
    "Kanya is often represented with grain, a symbol of discernment and attentive everyday work.",
    "कन्या के साथ अनाज का प्रतीक जुड़ा है, जो विवेक और रोज़मर्रा के काम में बारीकी दर्शाता है।",
    "M24 41V10m0 22q-12-1-12-12 10 1 12 12zm0-9q-9-2-9-11 8 1 9 11zm0 13q12-1 12-12-10 1-12 12zm0-11q9-2 9-11-8 1-9 11zm0-13q-5-5 0-9 5 4 0 9zM12 43h24"
  ],
  [
    "Libra",
    "Tula",
    "तुला",
    "Scales",
    "तराज़ू",
    "Air",
    "वायु",
    "Venus",
    "शुक्र",
    "The scales suggest weighing choices, finding proportion and making space for both sides.",
    "तराज़ू विकल्पों को तौलने, संतुलन साधने और दोनों पक्षों को जगह देने का प्रतीक है।",
    "M24 7v32m-9 2h18M8 15h32M12 16 5 29h14zm24 0-7 13h14zM5 29q2 6 7 6t7-6m10 0q2 6 7 6t7-6"
  ],
  [
    "Scorpio",
    "Vrishchik",
    "वृश्चिक",
    "Scorpion",
    "बिच्छू",
    "Water",
    "जल",
    "Mars",
    "मंगल",
    "The scorpion evokes guarded depth and attention to what lies beneath appearances.",
    "बिच्छू गहराई और दिखने वाली बातों के पीछे छिपे पहलुओं पर ध्यान देने का प्रतीक है।",
    "M21 20q-5-7-9-3-4 4 2 8l7 4m6-9q5-7 9-3 4 4-2 8l-7 4m-6-1q3-4 6 0v7l-3 4-3-4zm3 11q4 5 11 1 9-5 2-11l-3-1m3 1 1-5M19 27l-6 4m7 1-5 6m14-11 6 4m-7 1 5 6"
  ],
  [
    "Sagittarius",
    "Dhanu",
    "धनु",
    "Bow and arrow",
    "धनुष-बाण",
    "Fire",
    "अग्नि",
    "Jupiter",
    "गुरु",
    "The drawn bow suggests setting a direction and looking beyond familiar ground.",
    "खींचा हुआ धनुष दिशा तय करने और परिचित सीमाओं से आगे देखने का प्रतीक है।",
    "M9 7q31 3 32 34L9 7zm4 27 24-24m-9 0h9v9M8 39l5-5m-7 0h7v7"
  ],
  [
    "Capricorn",
    "Makar",
    "मकर",
    "Makara",
    "मकर",
    "Earth",
    "पृथ्वी",
    "Saturn",
    "शनि",
    "Makara is a water-creature motif. This Saturn-ruled earth sign is traditionally read through effort and time.",
    "मकर एक जलीय जीव का प्रतीक है। शनि की इस पृथ्वी राशि की व्याख्या प्रयास और समय के संदर्भ में की जाती है।",
    "M6 27l7-13 9-4 8 6-4 6h-6l-5 7 7 7q9 4 14-5 3-7 9-7-1 10-8 14-14 10-27-1zm14-11h1m-14 12 8 1m11 12q8 4 14-2"
  ],
  [
    "Aquarius",
    "Kumbh",
    "कुंभ",
    "Water vessel",
    "जल का घड़ा",
    "Air",
    "वायु",
    "Saturn",
    "शनि",
    "The vessel suggests holding and sharing resources. Kumbh belongs to the air group in this classification.",
    "घड़ा साधनों को सँभालने और बाँटने का प्रतीक है। इस वर्गीकरण में कुंभ वायु राशि है।",
    "M13 8h15v5l-2 3q5 2 5 9a10 10 0 0 1-20 0q0-7 5-9l-3-3zm18 13q8-3 8 3m-4 4q4-3 7 0m-8 5q4-3 8 1m-8 5q4-3 8 0M8 43h21"
  ],
  [
    "Pisces",
    "Meen",
    "मीन",
    "Two fish",
    "दो मछलियाँ",
    "Water",
    "जल",
    "Jupiter",
    "गुरु",
    "The paired fish evoke movement between different currents and an openness to more than one perspective.",
    "दो मछलियाँ अलग धाराओं के बीच गति और एक से अधिक दृष्टिकोणों के प्रति खुलेपन का प्रतीक हैं।",
    "M11 13q10-8 20 0l7-4v9l-7-4q-10 8-20 0zm26 22q-10-8-20 0l-7-4v9l7-4q10 8 20 0zM16 14h1m14 21h1M10 24q14-4 28 0"
  ]
];
const serviceIcons = {
  "personal-consultation": "M8 10h32v21H23l-8 7v-7H8zM14 17h20m-20 6h14m8-21v7m-3-4h6",
  "match-making": "M18 15c-4-7-14-3-13 4 1 7 13 14 19 19 6-5 18-12 19-19 1-7-9-11-13-4l-6 6zm-5 8 5 5m17-5-5 5m-6-22v7m-3-4h6",
  "muhurt": "M8 11h32v30H8zm0 9h32M15 7v8m18-8v8m-9 10v11m-5-6h10m-9-4 8 8m0-8-8 8",
  "marriage-relationship": "M26 33c-4 5-10 6-15 3-6-4-7-11-4-16l5-8a10 10 0 0 1 17 10m-7-7c4-5 10-6 15-3 6 4 7 11 4 16l-5 8a10 10 0 0 1-17-10m-2 4 14-12",
  "birth-time-suggestion": "M24 10a15 15 0 1 1-12 6m12 0v9l6 4M8 8v10h10M25 5h4m-5 34v-3m15-11h-3",
  "critical-illness-support": "M6 30l9 9h18l9-9m-30 1 8 3h8l8-3m-20-13c0-6 6-7 8-3 2-4 8-3 8 3 0 5-8 10-8 10s-8-5-8-10z",
  "child-birth-time-enquiry": "M19 8a12 12 0 1 0 18 17c-11 4-19-4-18-17zm16 0v10m-5-5h10M8 34q15 12 31 0m-25 7h19",
  "birth-chart-reading": "M7 7h34v34H7zm0 0 34 34m0-34L7 41m0-17 17-17 17 17-17 17zM23 22h2v4h-2z"
};

function icon(path, type) {
  if (!path) throw Error('Missing artwork for ' + type);
  return '<span class="astro-icon '+type+'" aria-hidden="true"><svg viewBox="0 0 48 48" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg></span>';
}

module.exports = { rashis, rashiIcon: rashi => icon(rashi[11], 'rashi-icon'), serviceIcon: slug => icon(serviceIcons[slug], 'service-icon') };
