import urllib.request
import urllib.parse
import re
import json
import time
import os
import concurrent.futures

HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
}

def get_session_and_centers():
    print("Connecting to Shree Tirupati Courier network.aspx...")
    req = urllib.request.Request('https://www.shreetirupaticourier.net/network.aspx', headers=HEADERS)
    html = urllib.request.urlopen(req, timeout=15).read().decode('utf-8')
    
    vs = re.search(r'id=\"__VIEWSTATE\"\s+value=\"([^\"]*)\"', html).group(1)
    ev = re.search(r'id=\"__EVENTVALIDATION\"\s+value=\"([^\"]*)\"', html).group(1)
    vsg_match = re.search(r'id=\"__VIEWSTATEGENERATOR\"\s+value=\"([^\"]*)\"', html)
    vsg = vsg_match.group(1) if vsg_match else ''
    
    match = re.search(r'id=\"hfCenterName\"\s+value=\"([^\"]*)\"', html)
    all_centers = match.group(1).split('|') if match else []
    print(f"Total network centers found: {len(all_centers)}")
    
    return vs, vsg, ev, all_centers

def filter_gujarat_candidates(centers):
    out_of_state_keywords = [
        '(PB)', '(UP)', '(MH)', '(MP)', '(KA)', '(RJ)', '(TN)', '(KL)', '(WB)', '(BR)', '(JH)', '(UK)', '(HP)', '(HR)', '(AP)', '(ODISHA)', '(SIKKIM)', '(CHHATTISGARH)', '(J AND K)', '(GOA)',
        'MUMBAI', 'PUNE', 'NASHIK', 'NAGPUR', 'THANE', 'DELHI', 'NOIDA', 'GURGAON', 'HYDERABAD', 'BANGALORE', 'CHENNAI', 'KOLKATA', 
        'JAIPUR', 'JODHPUR', 'UDAIPUR', 'INDORE', 'BHOPAL', 'GWALIOR', 'JABALPUR', 'PATNA', 'RANCHI', 'LUCKNOW', 'KANPUR', 
        'VARANASI', 'AGRA', 'MEERUT', 'CHANDIGARH', 'LUDHIANA', 'AMRITSAR', 'FARIDABAD', 'GHAZIABAD', 'ALIGARH', 'BAREILLY', 
        'MORADABAD', 'SAHARANPUR', 'GORAKHPUR', 'FIROZABAD', 'JHANSI', 'MUZAFFARNAGAR', 'MATHURA', 'AYODHYA', 'PRAYAGRAJ',
        'ALLAHABAD', 'AURANGABAD', 'KOLHAPUR', 'SOLAPUR', 'AMRAVATI', 'NANDED', 'JALGAON', 'AKOLA', 'LATUR', 'DHULE',
        'AHMEDNAGAR', 'CHANDRAPUR', 'PARBHANI', 'JALNA', 'BHIWANDI', 'PANVEL', 'KALYAN', 'DOMBIVLI', 'ULHASNAGAR',
        'SATARA', 'SANGLI', 'RATNAGIRI', 'SINDHUDURG', 'KOTA', 'BIKANER', 'AJMER', 'BHILWARA', 'ALWAR', 'SIKAR',
        'SRI GANGANAGAR', 'CHITTORGARH', 'UJJAIN', 'SAGAR', 'DEWAS', 'SATNA', 'RATLAM', 'REWA', 'KATNI', 'SINGRAULI',
        'BURHANPUR', 'KHANDWA', 'BHIND', 'CHHINDWARA', 'GUNA', 'SHIVPURI', 'VIDISHA', 'DAMOH', 'MANDSAUR', 'KHARGONE', 'NEEMUCH'
    ]
    candidates = []
    for c in centers:
        up = c.upper().strip()
        if not up:
            continue
        if any(kw in up for kw in out_of_state_keywords):
            continue
        candidates.append(c)
    return candidates

def fetch_center_details(name, vs, vsg, ev):
    try:
        data = {
            '__VIEWSTATE': vs,
            '__VIEWSTATEGENERATOR': vsg,
            '__EVENTVALIDATION': ev,
            'txtNetwork': name,
            'btnNetwork': 'Go'
        }
        encoded = urllib.parse.urlencode(data).encode('utf-8')
        preq = urllib.request.Request('https://www.shreetirupaticourier.net/network.aspx', data=encoded, headers=HEADERS)
        phtml = urllib.request.urlopen(preq, timeout=12).read().decode('utf-8')
        
        tbl_match = re.search(r'<table id=\"CenterTbl\"[^>]*>(.*?)</table>', phtml, re.DOTALL)
        if not tbl_match:
            return None
            
        tds = re.findall(r'<td[^>]*>(.*?)</td>', tbl_match.group(1), re.DOTALL)
        tds = [re.sub(r'<[^>]+>', '', t).strip() for t in tds]
        
        # Check if state is Gujarat or pincode is 36/37/38/39
        full_text = " ".join(tds)
        is_gujarat = bool(re.search(r'\bgujarat\b', full_text, re.IGNORECASE))
        
        # Parse Pincode
        pin_match = re.search(r'\b(3[6-9]\d{4})\b', full_text)
        if not is_gujarat and not pin_match:
            return None # Skip non-Gujarat
            
        office_pincode = pin_match.group(1) if pin_match else ""
        
        # Office Name
        office_name = tds[0] if len(tds) > 0 and tds[0] else name
        
        # Agency
        agency_name = tds[1] if len(tds) > 1 else ""
        if "ONLY FOR CENTER SELECTION" in agency_name.upper():
            return None # Skip category headers like bare 'AHMEDABAD' or 'SURAT'
            
        # Extract phone / mobile / email
        phone = ""
        mobile = ""
        email = ""
        address_parts = []
        
        for item in tds[2:]:
            if not item:
                continue
            if re.search(r'\bgujarat\b', item, re.IGNORECASE):
                continue
            if re.search(r'email\s*:', item, re.IGNORECASE):
                email = re.sub(r'email\s*:', '', item, flags=re.IGNORECASE).strip()
            elif re.search(r'mobile\s*no\.?:', item, re.IGNORECASE):
                mobile = re.sub(r'mobile\s*no\.?:', '', item, flags=re.IGNORECASE).strip()
            elif re.search(r'ph\d?:', item, re.IGNORECASE):
                phone = item.strip()
            else:
                address_parts.append(item)
                
        full_address = ", ".join(address_parts).strip(", ")
        
        # Extract City
        city = ""
        if "-" in office_name:
            city = office_name.split("-")[0].strip()
        else:
            city = office_name.split("(")[0].strip()
            
        # Zone detection
        zone = "Gujarat"
        if office_pincode.startswith("37"):
            zone = "Kutch"
        elif office_pincode.startswith("36"):
            zone = "Saurashtra"
        elif any(k in office_name.upper() for k in ["BHUJ", "GANDHIDHAM", "ANJAR", "MANDVI", "KUTCH"]):
            zone = "Kutch"
        elif any(k in office_name.upper() for k in ["RAJKOT", "BHAVNAGAR", "JAMNAGAR", "JUNAGADH", "AMRELI", "MORBI", "SURENDRANAGAR", "PORBANDAR", "BOTAD"]):
            zone = "Saurashtra"

        # Regional Office
        ro_name = ""
        ro_email = ""
        ro_address = ""
        ro_match = re.search(r'<table id=\"ROTbl\"[^>]*>(.*?)</table>', phtml, re.DOTALL)
        if ro_match:
            ro_tds = [re.sub(r'<[^>]+>', '', t).strip() for t in re.findall(r'<td[^>]*>(.*?)</td>', ro_match.group(1), re.DOTALL)]
            if ro_tds:
                ro_name = ro_tds[0]
                ro_addr_parts = []
                for rt in ro_tds[1:]:
                    if not rt:
                        continue
                    if re.search(r'email\s*:', rt, re.IGNORECASE):
                        ro_email = re.sub(r'email\s*:', '', rt, flags=re.IGNORECASE).strip()
                    else:
                        ro_addr_parts.append(rt)
                ro_address = ", ".join(ro_addr_parts)

        return {
            'officeName': office_name,
            'officePincode': office_pincode,
            'agencyName': agency_name,
            'address': full_address,
            'phone': phone,
            'mobile': mobile,
            'email': email,
            'city': city,
            'state': 'Gujarat',
            'zone': zone,
            'regionalOffice': {
                'name': ro_name,
                'address': ro_address,
                'email': ro_email
            }
        }
    except Exception as e:
        return None

def main():
    vs, vsg, ev, all_centers = get_session_and_centers()
    candidates = filter_gujarat_candidates(all_centers)
    print(f"Filtered to {len(candidates)} potential Gujarat centers.")
    
    results = []
    completed = 0
    total = len(candidates)
    
    # Run with 10 concurrent threads
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
        future_to_name = {
            executor.submit(fetch_center_details, name, vs, vsg, ev): name 
            for name in candidates
        }
        for future in concurrent.futures.as_completed(future_to_name):
            completed += 1
            if completed % 50 == 0 or completed == total:
                print(f"Progress: {completed}/{total} ({len(results)} Gujarat offices verified)...")
            res = future.result()
            if res and res.get('officeName') and (res.get('state') == 'Gujarat' or res.get('officePincode')):
                results.append(res)
                
    print(f"\nCompleted! Total verified Gujarat offices: {len(results)}")
    
    # Save to JSON
    os.makedirs('src/data', exist_ok=True)
    out_file = 'src/data/gujarat_offices.json'
    with open(out_file, 'w', encoding='utf-8') as f:
        json.dump(results, f, indent=2, ensure_ascii=False)
        
    print(f"Successfully saved {len(results)} Gujarat offices to {out_file}")

if __name__ == '__main__':
    main()
