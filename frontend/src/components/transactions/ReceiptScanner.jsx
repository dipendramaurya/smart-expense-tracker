import { Camera, ScanLine } from 'lucide-react';
export default function ReceiptScanner() { return <button className="receipt-scanner" type="button"><Camera size={18} /><span>Scan a receipt</span><ScanLine size={17} /></button>; }
