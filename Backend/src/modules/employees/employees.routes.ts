import { Router } from 'express';

const router = Router();

// Mock Data
const employees = [
    { id: 1, name: 'John Doe', role: 'Manager', status: 'Active', department: 'Sales' },
    { id: 2, name: 'Jane Smith', role: 'Developer', status: 'Active', department: 'IT' }
];

router.get('/', (req, res) => {
    res.json(employees);
});

router.post('/', (req, res) => {
    const newEmployee = { id: employees.length + 1, ...req.body, status: 'Active' };
    employees.push(newEmployee);
    res.status(201).json(newEmployee);
});

router.get('/:id', (req, res) => {
    const emp = employees.find(e => e.id === parseInt(req.params.id));
    if (emp) res.json(emp);
    else res.status(404).json({ message: 'Employee not found' });
});

router.put('/:id', (req, res) => {
    const index = employees.findIndex(e => e.id === parseInt(req.params.id));
    if (index !== -1) {
        employees[index] = { ...employees[index], ...req.body };
        res.json(employees[index]);
    } else {
        res.status(404).json({ message: 'Employee not found' });
    }
});

export default router;
