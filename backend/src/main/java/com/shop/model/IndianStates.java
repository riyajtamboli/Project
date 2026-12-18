package com.shop.model;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/** India's states and union territories with their GST state codes. The website's state list must match these names. */
public final class IndianStates {
    private IndianStates() {}

    /** Used to check addresses. Keep it in step with CODES below. */
    public static final String NAME_PATTERN = "^(Jammu and Kashmir|Himachal Pradesh|Punjab|Chandigarh|Uttarakhand|Haryana"
            + "|Delhi|Rajasthan|Uttar Pradesh|Bihar|Sikkim|Arunachal Pradesh|Nagaland|Manipur|Mizoram|Tripura|Meghalaya"
            + "|Assam|West Bengal|Jharkhand|Odisha|Chhattisgarh|Madhya Pradesh|Gujarat"
            + "|Dadra and Nagar Haveli and Daman and Diu|Maharashtra|Karnataka|Goa|Lakshadweep|Kerala|Tamil Nadu"
            + "|Puducherry|Andaman and Nicobar Islands|Telangana|Andhra Pradesh|Ladakh)$";

    private static final Map<String, String> CODES = new LinkedHashMap<>();

    static {
        String[][] all = {
                {"01", "Jammu and Kashmir"}, {"02", "Himachal Pradesh"}, {"03", "Punjab"}, {"04", "Chandigarh"},
                {"05", "Uttarakhand"}, {"06", "Haryana"}, {"07", "Delhi"}, {"08", "Rajasthan"}, {"09", "Uttar Pradesh"},
                {"10", "Bihar"}, {"11", "Sikkim"}, {"12", "Arunachal Pradesh"}, {"13", "Nagaland"}, {"14", "Manipur"},
                {"15", "Mizoram"}, {"16", "Tripura"}, {"17", "Meghalaya"}, {"18", "Assam"}, {"19", "West Bengal"},
                {"20", "Jharkhand"}, {"21", "Odisha"}, {"22", "Chhattisgarh"}, {"23", "Madhya Pradesh"}, {"24", "Gujarat"},
                {"26", "Dadra and Nagar Haveli and Daman and Diu"}, {"27", "Maharashtra"}, {"29", "Karnataka"},
                {"30", "Goa"}, {"31", "Lakshadweep"}, {"32", "Kerala"}, {"33", "Tamil Nadu"}, {"34", "Puducherry"},
                {"35", "Andaman and Nicobar Islands"}, {"36", "Telangana"}, {"37", "Andhra Pradesh"}, {"38", "Ladakh"},
        };
        for (String[] s : all) CODES.put(s[0], s[1]);
    }

    /** Union territories without their own legislature charge UTGST in place of SGST. */
    private static final Set<String> UTGST = Set.of("04", "26", "31", "35", "38");

    public static String nameOf(String code) {
        return CODES.get(code);
    }

    /** Null for anything that isn't exactly one of the names, such as addresses saved before the list existed. */
    public static String codeOf(String name) {
        if (name == null) return null;
        for (var e : CODES.entrySet()) if (e.getValue().equalsIgnoreCase(name.trim())) return e.getKey();
        return null;
    }

    public static boolean chargesUtgst(String code) {
        return UTGST.contains(code);
    }
}
