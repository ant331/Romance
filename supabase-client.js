const SUPABASE_URL = 'https://djjcntnckqrxraiuwjmy.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRqamNudG5ja3FyeHJhaXV3am15Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI5MDAxNTUsImV4cCI6MjA4ODQ3NjE1NX0.8vYCd2UN4273DIZlxS0F23m899LyxOMsZXldRteYsI8';

if (typeof supabase === 'undefined') {
    console.error("Supabase library not found!");
} else {
    window.supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// --- GLOBAL DATA HELPERS (OPTIMIZED FOR SPEED) ---
window.api = {
    
    // 1. CACHED FETCH: Instantly loads districts from memory if previously downloaded
    async getDistricts() {
        const cached = sessionStorage.getItem('rtv_districts');
        if (cached) return JSON.parse(cached); // Instant return!

        // If not cached, fetch from DB (only the 'name' column)
        const { data, error } = await window.supabaseClient
            .from('districts')
            .select('name')
            .order('name');
            
        if (!error && data) {
            sessionStorage.setItem('rtv_districts', JSON.stringify(data)); // Save for next time
            return data;
        }
        return [];
    },

    // 2. PAGINATED FETCH: Only grabs exactly what the table needs to show right now
    async getFastInventory(page = 0, itemsPerPage = 50) {
        const start = page * itemsPerPage;
        const end = start + itemsPerPage - 1;

        const { data, count, error } = await window.supabaseClient
            .from('inventory')
            // Don't use '*', specify exactly what the table needs to reduce file size
            .select('id, item_name, category, district, status', { count: 'exact' }) 
            .order('created_at', { ascending: false })
            .range(start, end); // Only grab 50 rows
        
        if (error) console.error("Inventory Fetch Error:", error);
        return { data: data || [], totalCount: count || 0 };
    },

    // 3. SERVER-SIDE SEARCH: Makes the database do the searching, not the browser
    async searchInventory(searchTerm) {
        const { data, error } = await window.supabaseClient
            .from('inventory')
            .select('id, item_name, category, district, status')
            .or(`id.ilike.%${searchTerm}%,item_name.ilike.%${searchTerm}%`)
            .limit(20); // Only bring back the top 20 matches instantly
            
        if (error) console.error("Search Error:", error);
        return data || [];
    },

    // --- STANDARD OPERATIONS ---
    
    async logMovement(itemId, action, details) {
        const user = JSON.parse(sessionStorage.getItem('loggedInUser'));
        const { error } = await window.supabaseClient.from('movement_logs').insert([{
            item_id: itemId,
            action: action,
            details: details,
            user_email: user ? user.email : 'Unknown',
            timestamp: new Date().toISOString()
        }]);
        if (error) console.error("Logging Error:", error);
    },

    async updateItem(id, updates) {
        const { error } = await window.supabaseClient.from('inventory').update(updates).eq('id', id);
        if (error) console.error("Update Error:", error);
        return { error };
    }
};