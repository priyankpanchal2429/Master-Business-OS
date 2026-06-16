async function test() {
    try {
        // Fetch machines
        const mRes = await fetch('http://localhost:5001/api/machines');
        const mData = await mRes.json();
        const machine = mData.data[0];
        console.log("Machine:", machine.name, machine._id);

        // Fetch models
        const modRes = await fetch(`http://localhost:5001/api/machines/${machine._id}/models`);
        const modData = await modRes.json();
        const model = modData.data[0];
        console.log("Model:", model.model_number, model._id);

        // Fetch inventory
        const invRes = await fetch('http://localhost:5001/api/inventory/items');
        const invData = await invRes.json();
        const inventoryItem = invData.data[0];
        console.log("Inventory Item:", inventoryItem.name, inventoryItem._id);

        // Build payload
        const updatedPartsPayload = [
            ...(model.parts || []).map(p => ({
                part_id: p.part_id._id || p.part_id,
                quantity_required: p.quantity_required,
                manual_price: p.manual_price,
                manual_size: p.manual_size,
                notes: p.notes
            })),
            { part_id: inventoryItem._id, quantity_required: 1 }
        ];

        console.log("Payload:", JSON.stringify(updatedPartsPayload, null, 2));

        // Update model
        const putRes = await fetch(`http://localhost:5001/api/machines/models/${model._id}`, { 
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ parts: updatedPartsPayload })
        });
        const putData = await putRes.json();
        
        if (!putData.success) {
            console.error("API Error Response:", putData);
        } else {
            console.log("Response Parts Length:", putData.data.parts.length);
        }

    } catch (e) {
        console.error("Fetch Error:", e.message);
    }
}
test();
