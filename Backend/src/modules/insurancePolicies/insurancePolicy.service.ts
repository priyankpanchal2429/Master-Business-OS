import InsurancePolicy, {
    BusinessPolicyCategory,
    IInsurancePolicy,
    IInsurancePolicyTerm,
} from '../../models/InsurancePolicy';

export interface CreateInsurancePolicyInput {
    policy_name: string;
    category?: BusinessPolicyCategory;
    covered_asset?: string;
    current_policy?: IInsurancePolicyTerm | null;
    renewal_history?: IInsurancePolicyTerm[];
}

export class InsurancePolicyService {
    /**
     * Get all business insurance policies sorted by expiry date ascending.
     */
    static async getAllPolicies(): Promise<IInsurancePolicy[]> {
        return InsurancePolicy.find({}).sort({
            'current_policy.expiry_date': 1,
            createdAt: -1,
        });
    }

    /**
     * Get a single business insurance policy by ID.
     */
    static async getPolicyById(id: string): Promise<IInsurancePolicy | null> {
        return InsurancePolicy.findById(id);
    }

    /**
     * Create a new business insurance policy with optional initial active term.
     */
    static async createPolicy(data: CreateInsurancePolicyInput): Promise<IInsurancePolicy> {
        const trimmedName = (data.policy_name || '').trim();
        if (!trimmedName) {
            throw new Error('Policy name is required.');
        }

        const history =
            data.renewal_history && data.renewal_history.length > 0
                ? data.renewal_history
                : data.current_policy
                  ? [data.current_policy]
                  : [];

        const policy = new InsurancePolicy({
            ...data,
            policy_name: trimmedName,
            covered_asset: (data.covered_asset || '').trim(),
            renewal_history: history,
        });

        return policy.save();
    }

    /**
     * Update business insurance policy metadata or active term details.
     */
    static async updatePolicy(
        id: string,
        updateData: Partial<IInsurancePolicy>,
    ): Promise<IInsurancePolicy | null> {
        const sanitized = { ...updateData };
        if (typeof sanitized.policy_name === 'string') {
            sanitized.policy_name = sanitized.policy_name.trim();
            if (!sanitized.policy_name) {
                throw new Error('Policy name cannot be empty.');
            }
        }
        if (typeof sanitized.covered_asset === 'string') {
            sanitized.covered_asset = sanitized.covered_asset.trim();
        }
        return InsurancePolicy.findByIdAndUpdate(id, sanitized, {
            new: true,
            runValidators: true,
        });
    }

    /**
     * Log a policy renewal: preserves prior active term in renewal_history and sets the new active term.
     */
    static async logRenewal(
        id: string,
        renewal: IInsurancePolicyTerm,
    ): Promise<IInsurancePolicy | null> {
        const policy = await InsurancePolicy.findById(id);
        if (!policy) {
            throw new Error('Insurance policy not found.');
        }

        if (
            policy.current_policy &&
            (policy.current_policy.expiry_date || policy.current_policy.policy_number)
        ) {
            const alreadyInHistory = policy.renewal_history.some(
                (h) =>
                    h.policy_number === policy.current_policy?.policy_number &&
                    h.expiry_date === policy.current_policy?.expiry_date,
            );
            if (!alreadyInHistory) {
                policy.renewal_history.push(policy.current_policy);
            }
        }

        policy.renewal_history.push(renewal);
        policy.current_policy = renewal;

        return policy.save();
    }

    /**
     * Delete a business insurance policy.
     */
    static async deletePolicy(id: string): Promise<boolean> {
        const result = await InsurancePolicy.findByIdAndDelete(id);
        return !!result;
    }
}
