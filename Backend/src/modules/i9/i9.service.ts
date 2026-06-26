import { I9Form, II9Form } from './i9.model';

export class I9Service {
  public static async getAllForms(): Promise<II9Form[]> {
    return await I9Form.find().populate('employeeId', 'firstName lastName email').sort({ createdAt: -1 });
  }

  public static async getFormById(id: string): Promise<II9Form | null> {
    return await I9Form.findById(id).populate('employeeId', 'firstName lastName email');
  }

  public static async createForm(data: Partial<II9Form>): Promise<II9Form> {
    const form = new I9Form(data);
    return await form.save();
  }

  public static async updateForm(id: string, data: Partial<II9Form>): Promise<II9Form | null> {
    return await I9Form.findByIdAndUpdate(id, data, { new: true });
  }

  public static async deleteForm(id: string): Promise<II9Form | null> {
    return await I9Form.findByIdAndDelete(id);
  }
}
