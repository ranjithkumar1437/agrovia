-- ============================================================================
-- AGROVIA / MandiMitra-AI — Seed MSP Data
-- Migration: 002_seed_msp_data
-- Seeds the msp_entries table with curated official MSP data from msp.json
-- ============================================================================

INSERT INTO public.msp_entries (crop, variety_note, season, marketing_year, price_per_quintal, notification_title, source_url, effective_date, last_verified_on)
VALUES
    ('Paddy', 'Common (Grade A: ₹2,461/qtl)', 'Kharif 2026-27', '2026-27', 2441,
     'Cabinet Committee on Economic Affairs (CCEA) MSP for Kharif Crops 2026-27',
     'https://desagri.gov.in/document-category/minimum-support-prices/',
     '2026-10-01', '2026-11-26'),

    ('Cotton', 'Medium Staple (Long Staple: ₹8,667/qtl)', 'Kharif 2026-27', '2026-27', 8267,
     'Cabinet Committee on Economic Affairs (CCEA) MSP for Kharif Crops 2026-27',
     'https://desagri.gov.in/document-category/minimum-support-prices/',
     '2026-10-01', '2026-11-26'),

    ('Maize', NULL, 'Kharif 2026-27', '2026-27', 2410,
     'Cabinet Committee on Economic Affairs (CCEA) MSP for Kharif Crops 2026-27',
     'https://desagri.gov.in/document-category/minimum-support-prices/',
     '2026-10-01', '2026-11-26'),

    ('Groundnut', NULL, 'Kharif 2026-27', '2026-27', 6783,
     'Cabinet Committee on Economic Affairs (CCEA) MSP for Kharif Crops 2026-27',
     'https://desagri.gov.in/document-category/minimum-support-prices/',
     '2026-10-01', '2026-11-26'),

    ('Jowar', 'Hybrid', 'Kharif 2026-27', '2026-27', 3671,
     'Cabinet Committee on Economic Affairs (CCEA) MSP for Kharif Crops 2026-27',
     'https://desagri.gov.in/document-category/minimum-support-prices/',
     '2026-10-01', '2026-11-26'),

    ('Bajra', NULL, 'Kharif 2026-27', '2026-27', 2825,
     'Cabinet Committee on Economic Affairs (CCEA) MSP for Kharif Crops 2026-27',
     'https://desagri.gov.in/document-category/minimum-support-prices/',
     '2026-10-01', '2026-11-26'),

    ('Red Gram (Tur)', NULL, 'Kharif 2026-27', '2026-27', 7750,
     'Cabinet Committee on Economic Affairs (CCEA) MSP for Kharif Crops 2026-27',
     'https://desagri.gov.in/document-category/minimum-support-prices/',
     '2026-10-01', '2026-11-26'),

    ('Green Gram (Moong)', NULL, 'Kharif 2026-27', '2026-27', 8862,
     'Cabinet Committee on Economic Affairs (CCEA) MSP for Kharif Crops 2026-27',
     'https://desagri.gov.in/document-category/minimum-support-prices/',
     '2026-10-01', '2026-11-26'),

    ('Black Gram (Urad)', NULL, 'Kharif 2026-27', '2026-27', 7400,
     'Cabinet Committee on Economic Affairs (CCEA) MSP for Kharif Crops 2026-27',
     'https://desagri.gov.in/document-category/minimum-support-prices/',
     '2026-10-01', '2026-11-26'),

    ('Soybean', 'Yellow', 'Kharif 2026-27', '2026-27', 4992,
     'Cabinet Committee on Economic Affairs (CCEA) MSP for Kharif Crops 2026-27',
     'https://desagri.gov.in/document-category/minimum-support-prices/',
     '2026-10-01', '2026-11-26'),

    ('Wheat', NULL, 'Rabi 2026-27', '2026-27', 2425,
     'Cabinet Committee on Economic Affairs (CCEA) MSP for Rabi Crops 2026-27',
     'https://desagri.gov.in/document-category/minimum-support-prices/',
     '2026-04-01', '2026-11-26'),

    ('Bengal Gram (Chana)', 'Desi', 'Rabi 2026-27', '2026-27', 5650,
     'Cabinet Committee on Economic Affairs (CCEA) MSP for Rabi Crops 2026-27',
     'https://desagri.gov.in/document-category/minimum-support-prices/',
     '2026-04-01', '2026-11-26'),

    ('Mustard', NULL, 'Rabi 2026-27', '2026-27', 5950,
     'Cabinet Committee on Economic Affairs (CCEA) MSP for Rabi Crops 2026-27',
     'https://desagri.gov.in/document-category/minimum-support-prices/',
     '2026-04-01', '2026-11-26')
ON CONFLICT (crop, season, marketing_year) DO UPDATE SET
    variety_note = EXCLUDED.variety_note,
    price_per_quintal = EXCLUDED.price_per_quintal,
    notification_title = EXCLUDED.notification_title,
    source_url = EXCLUDED.source_url,
    effective_date = EXCLUDED.effective_date,
    last_verified_on = EXCLUDED.last_verified_on,
    updated_at = now();

-- ============================================================================
-- Seed crop dictionary with canonical names and multilingual aliases
-- ============================================================================

INSERT INTO public.crop_dictionary (canonical, aliases_en, aliases_te, aliases_hi, agmarknet_names)
VALUES
    ('Paddy', '{"rice", "dhan", "paddy rice"}', '{"వరి", "ధాన్యం"}', '{"धान", "चावल"}', '{"Paddy(Dhan)(Common)", "Paddy"}'),
    ('Cotton', '{"kapas"}', '{"పత్తి"}', '{"कपास"}', '{"Cotton"}'),
    ('Chilli', '{"chili", "mirchi", "red chilli", "dry chillies", "green chilli"}', '{"మిర్చి", "ఎండు మిర్చి"}', '{"मिर्ची", "लाल मिर्च"}', '{"Chilli Red", "Dry Chillies", "Green Chilli"}'),
    ('Maize', '{"corn", "makka"}', '{"మొక్కజొన్న"}', '{"मक्का"}', '{"Maize"}'),
    ('Jowar', '{"sorghum", "jonna"}', '{"జొన్న"}', '{"ज्वार"}', '{"Jowar(Sorghum)"}'),
    ('Wheat', '{"godi", "godhuma"}', '{"గోధుమ"}', '{"गेहूँ"}', '{"Wheat"}'),
    ('Groundnut', '{"peanut", "moongphali"}', '{"వేరుశెనగ"}', '{"मूँगफली"}', '{"Groundnut"}'),
    ('Turmeric', '{"haldi", "pasupu"}', '{"పసుపు"}', '{"हल्दी"}', '{"Turmeric"}'),
    ('Soybean', '{"soya", "soyabean"}', '{"సోయాబీన్"}', '{"सोयाबीन"}', '{"Soyabean", "Soybean"}'),
    ('Red Gram (Tur)', '{"arhar", "toor dal", "tur dal"}', '{"కందులు"}', '{"अरहर", "तुअर दाल"}', '{"Arhar (Tur/Red Gram)(Whole)", "Red Gram"}'),
    ('Bengal Gram (Chana)', '{"chana", "chickpea", "gram"}', '{"శనగలు"}', '{"चना"}', '{"Bengal Gram(Gram)(Whole)", "Gram"}'),
    ('Green Gram (Moong)', '{"moong", "moong dal"}', '{"పెసలు"}', '{"मूँग"}', '{"Green Gram (Moong)(Whole)", "Moong"}'),
    ('Black Gram (Urad)', '{"urad", "urad dal"}', '{"మినుములు"}', '{"उड़द"}', '{"Black Gram (Urad Beans)(Whole)", "Urad"}'),
    ('Onion', '{"pyaaz"}', '{"ఉల్లిపాయ"}', '{"प्याज़"}', '{"Onion"}'),
    ('Tomato', '{"tamatar"}', '{"టమాట"}', '{"टमाटर"}', '{"Tomato"}'),
    ('Sugarcane', '{"ganna", "cheruku"}', '{"చెరకు"}', '{"गन्ना"}', '{"Sugarcane"}'),
    ('Bajra', '{"pearl millet", "sajja"}', '{"సజ్జ"}', '{"बाजरा"}', '{"Bajra(Pearl Millet/Cumbu)"}'),
    ('Mustard', '{"sarson", "rai"}', '{"ఆవాలు"}', '{"सरसों"}', '{"Mustard"}')
ON CONFLICT (canonical) DO UPDATE SET
    aliases_en = EXCLUDED.aliases_en,
    aliases_te = EXCLUDED.aliases_te,
    aliases_hi = EXCLUDED.aliases_hi,
    agmarknet_names = EXCLUDED.agmarknet_names,
    updated_at = now();
