import { Request, Response } from 'express';
import { I9Service } from './i9.service';

export class I9Controller {
  public static async getAllForms(req: Request, res: Response) {
    try {
      const forms = await I9Service.getAllForms();
      res.status(200).json(forms);
    } catch (error: any) {
      res.status(500).json({ message: 'Failed to get I-9 forms', error: error.message });
    }
  }

  public static async getFormById(req: Request, res: Response) {
    try {
      const form = await I9Service.getFormById(req.params.id);
      if (!form) {
        return res.status(404).json({ message: 'I-9 form not found' });
      }
      res.status(200).json(form);
    } catch (error: any) {
      res.status(500).json({ message: 'Failed to get I-9 form', error: error.message });
    }
  }

  public static async createForm(req: Request, res: Response) {
    try {
      const newForm = await I9Service.createForm(req.body);
      res.status(201).json(newForm);
    } catch (error: any) {
      res.status(500).json({ message: 'Failed to create I-9 form', error: error.message });
    }
  }

  public static async updateForm(req: Request, res: Response) {
    try {
      const updatedForm = await I9Service.updateForm(req.params.id, req.body);
      if (!updatedForm) {
        return res.status(404).json({ message: 'I-9 form not found' });
      }
      res.status(200).json(updatedForm);
    } catch (error: any) {
      res.status(500).json({ message: 'Failed to update I-9 form', error: error.message });
    }
  }

  public static async deleteForm(req: Request, res: Response) {
    try {
      const deletedForm = await I9Service.deleteForm(req.params.id);
      if (!deletedForm) {
        return res.status(404).json({ message: 'I-9 form not found' });
      }
      res.status(200).json({ message: 'I-9 form deleted successfully' });
    } catch (error: any) {
      res.status(500).json({ message: 'Failed to delete I-9 form', error: error.message });
    }
  }
}
