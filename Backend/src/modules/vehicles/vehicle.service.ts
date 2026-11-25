import Vehicle, { IVehicle, IInsuranceRenewal } from '../../models/Vehicle';

export class VehicleService {
    /**
     * Get all vehicles sorted by insurance expiry date ascending
     */
    static async getAllVehicles(): Promise<IVehicle[]> {
        return Vehicle.find({}).sort({ 'current_insurance.expiry_date': 1, createdAt: -1 });
    }

    /**
     * Get single vehicle by ID
     */
    static async getVehicleById(id: string): Promise<IVehicle | null> {
        return Vehicle.findById(id);
    }

    /**
     * Create a new vehicle with optional initial insurance
     */
    static async createVehicle(data: {
        registration_number: string;
        nickname: string;
        vehicle_type?: 'CAR' | 'TEMPO' | 'BIKE' | 'FORKLIFT' | 'OTHER';
        puc_expiry_date?: string;
        fitness_expiry_date?: string;
        current_insurance?: IInsuranceRenewal;
        renewal_history?: IInsuranceRenewal[];
    }): Promise<IVehicle> {
        const normalizedReg = data.registration_number.toUpperCase().trim().replace(/[\s-]/g, '');
        const existing = await Vehicle.findOne({ registration_number: normalizedReg });
        if (existing) {
            throw new Error(`Vehicle with registration ${normalizedReg} already exists.`);
        }

        const history = data.renewal_history && data.renewal_history.length > 0 
            ? data.renewal_history 
            : (data.current_insurance ? [data.current_insurance] : []);

        const vehicle = new Vehicle({
            ...data,
            registration_number: normalizedReg,
            renewal_history: history
        });

        return vehicle.save();
    }

    /**
     * Update vehicle metadata or existing current insurance
     */
    static async updateVehicle(id: string, updateData: Partial<IVehicle>): Promise<IVehicle | null> {
        if (updateData.registration_number) {
            updateData.registration_number = updateData.registration_number.toUpperCase().trim().replace(/[\s-]/g, '');
        }
        return Vehicle.findByIdAndUpdate(id, updateData, { new: true, runValidators: true });
    }

    /**
     * Log a new renewal:
     * - Archives the previous current_insurance to renewal_history
     * - Sets new renewal as current_insurance
     */
    static async logRenewal(id: string, renewal: IInsuranceRenewal): Promise<IVehicle | null> {
        const vehicle = await Vehicle.findById(id);
        if (!vehicle) {
            throw new Error('Vehicle not found.');
        }

        // If there was an existing current insurance, ensure it's in history before overwriting
        if (vehicle.current_insurance && (vehicle.current_insurance.expiry_date || vehicle.current_insurance.policy_number)) {
            const alreadyInHistory = vehicle.renewal_history.some(
                h => h.policy_number === vehicle.current_insurance?.policy_number &&
                     h.expiry_date === vehicle.current_insurance?.expiry_date
            );
            if (!alreadyInHistory) {
                vehicle.renewal_history.push(vehicle.current_insurance);
            }
        }

        // Add the new renewal to history as well
        vehicle.renewal_history.push(renewal);
        vehicle.current_insurance = renewal;

        return vehicle.save();
    }

    /**
     * Delete vehicle
     */
    static async deleteVehicle(id: string): Promise<boolean> {
        const result = await Vehicle.findByIdAndDelete(id);
        return !!result;
    }
}
