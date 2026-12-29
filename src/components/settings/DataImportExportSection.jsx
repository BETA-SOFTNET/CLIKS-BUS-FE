import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
    Database,
    Download,
    Upload,
    Package,
    Users,
    Truck,
    ShoppingBag,
    FileText,
    UserCheck,
    Loader2
} from 'lucide-react';
import {
    productsService,
    crmService,
    suppliersService,
    purchasesService,
    billingService,
    staffingService
} from '../../services';
import { customerService } from '../../services/customerService';
import { downloadRecordsAsCsv } from '../../utils/csvHelper';
import CsvBulkImportModal from '../common/CsvBulkImportModal';

const formatInr = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

const PRODUCT_EXPORT_COLUMNS = [
    'id', 'name', 'display_name', 'short_name', 'sku', 'category', 'brand', 'product_type',
    'unit', 'primary_unit', 'secondary_unit', 'conversion_rate', 'status', 'stock_status',
    'quantity', 'low_stock_threshold', 'min_stock', 'reorder_level', 'damaged_stock', 'expired_stock',
    'purchase_price', 'selling_price', 'wholesale_price', 'dealer_price', 'mrp',
    'discount_percentage', 'discount', 'barcode', 'serial_number', 'batch_number', 'expiry_date',
    'tax_percentage', 'gst_percentage', 'tax_type', 'hsn_code', 'warehouse_id', 'warehouse',
    'rack_number', 'rack_location', 'shelf_number', 'bin_number', 'zone',
    'has_warranty', 'warranty_period', 'is_perishable', 'item_role', 'group_id', 'subgroup_id',
    'is_group_product', 'is_weighted', 'raw_materials', 'attributes', 'image_url', 'created_at', 'updated_at'
];

const PRODUCT_SYSTEM_FIELDS = [
    { key: 'name', label: 'Product Name *', required: true, synonyms: ['name', 'product', 'item', 'title', 'product name', 'item name', 'designation'] },
    { key: 'sku', label: 'SKU / Code', synonyms: ['sku', 'code', 'product code', 'part number', 'model'] },
    { key: 'category', label: 'Category', synonyms: ['category', 'group', 'type', 'class'] },
    { key: 'quantity', label: 'Opening Stock (Quantity)', type: 'number', defaultNum: 0, synonyms: ['quantity', 'qty', 'stock', 'opening stock', 'units', 'count', 'on hand'] },
    { key: 'purchase_price', label: 'Purchase Price', type: 'number', defaultNum: 0, synonyms: ['purchase price', 'cost', 'cost price', 'buy price', 'purchase_price', 'buying rate'] },
    { key: 'selling_price', label: 'Selling Price', type: 'number', defaultNum: 0, synonyms: ['selling price', 'rate', 'price', 'sell price', 'selling_price', 'sales price'] },
    { key: 'barcode', label: 'Barcode', synonyms: ['barcode', 'upc', 'ean', 'bar code'] },
    { key: 'display_name', label: 'Display Name', synonyms: ['display_name', 'display name'] },
    { key: 'short_name', label: 'Short Name', synonyms: ['short_name', 'short name'] },
    { key: 'brand', label: 'Brand', synonyms: ['brand', 'manufacturer'] },
    { key: 'product_type', label: 'Product Type', synonyms: ['product_type', 'product type'] },
    { key: 'unit', label: 'Unit', synonyms: ['unit', 'uom'] },
    { key: 'primary_unit', label: 'Primary Unit', synonyms: ['primary_unit', 'primary unit'] },
    { key: 'secondary_unit', label: 'Secondary Unit', synonyms: ['secondary_unit', 'secondary unit'] },
    { key: 'conversion_rate', label: 'Conversion Rate', type: 'number', synonyms: ['conversion_rate', 'conversion rate'] },
    { key: 'status', label: 'Status', synonyms: ['status'] },
    { key: 'stock_status', label: 'Stock Status', synonyms: ['stock_status', 'stock status'] },
    { key: 'low_stock_threshold', label: 'Low Stock Threshold', type: 'number', synonyms: ['low_stock_threshold', 'low stock threshold'] },
    { key: 'min_stock', label: 'Min Stock', type: 'number', synonyms: ['min_stock', 'min stock'] },
    { key: 'reorder_level', label: 'Reorder Level', type: 'number', synonyms: ['reorder_level', 'reorder level'] },
    { key: 'damaged_stock', label: 'Damaged Stock', type: 'number', synonyms: ['damaged_stock', 'damaged stock'] },
    { key: 'expired_stock', label: 'Expired Stock', type: 'number', synonyms: ['expired_stock', 'expired stock'] },
    { key: 'wholesale_price', label: 'Wholesale Price', type: 'number', synonyms: ['wholesale_price', 'wholesale price'] },
    { key: 'dealer_price', label: 'Dealer Price', type: 'number', synonyms: ['dealer_price', 'dealer price'] },
    { key: 'mrp', label: 'MRP', type: 'number', synonyms: ['mrp'] },
    { key: 'discount_percentage', label: 'Discount %', type: 'number', synonyms: ['discount_percentage', 'discount %'] },
    { key: 'discount', label: 'Discount', type: 'number', synonyms: ['discount'] },
    { key: 'serial_number', label: 'Serial Number', synonyms: ['serial_number', 'serial number'] },
    { key: 'batch_number', label: 'Batch Number', synonyms: ['batch_number', 'batch number'] },
    { key: 'expiry_date', label: 'Expiry Date', synonyms: ['expiry_date', 'expiry date'] },
    { key: 'tax_percentage', label: 'Tax %', type: 'number', synonyms: ['tax_percentage', 'tax %', 'tax'] },
    { key: 'gst_percentage', label: 'GST %', type: 'number', synonyms: ['gst_percentage', 'gst %', 'gst'] },
    { key: 'tax_type', label: 'Tax Type', synonyms: ['tax_type', 'tax type'] },
    { key: 'hsn_code', label: 'HSN / SAC Code', synonyms: ['hsn_code', 'hsn', 'hsn code'] },
    { key: 'warehouse_id', label: 'Warehouse ID', synonyms: ['warehouse_id', 'warehouse id'] },
    { key: 'warehouse', label: 'Warehouse Name', synonyms: ['warehouse', 'godown'] },
    { key: 'rack_number', label: 'Rack Number', synonyms: ['rack_number', 'rack number'] },
    { key: 'rack_location', label: 'Rack Location', synonyms: ['rack_location', 'rack location'] },
    { key: 'shelf_number', label: 'Shelf Number', synonyms: ['shelf_number', 'shelf number'] },
    { key: 'bin_number', label: 'Bin Number', synonyms: ['bin_number', 'bin number'] },
    { key: 'zone', label: 'Zone', synonyms: ['zone'] },
    { key: 'has_warranty', label: 'Has Warranty', synonyms: ['has_warranty', 'has warranty'] },
    { key: 'warranty_period', label: 'Warranty Period', synonyms: ['warranty_period', 'warranty period'] },
    { key: 'is_perishable', label: 'Is Perishable', type: 'number', synonyms: ['is_perishable', 'is perishable'] },
    { key: 'item_role', label: 'Item Role', synonyms: ['item_role', 'item role'] },
    { key: 'group_id', label: 'Group ID', type: 'number', synonyms: ['group_id', 'group id'] },
    { key: 'subgroup_id', label: 'Subgroup ID', type: 'number', synonyms: ['subgroup_id', 'subgroup id'] },
    { key: 'is_group_product', label: 'Is Group Product', type: 'number', synonyms: ['is_group_product', 'is group product'] },
    { key: 'is_weighted', label: 'Is Weighted', type: 'number', synonyms: ['is_weighted', 'is weighted'] },
    { key: 'raw_materials', label: 'Raw Materials (JSON)', synonyms: ['raw_materials', 'raw materials'] },
    { key: 'attributes', label: 'Attributes / Variants (JSON)', synonyms: ['attributes', 'variants', 'properties', 'product attributes'] },
    { key: 'size', label: 'Size', synonyms: ['size', 'product size', 'variant size'] },
    { key: 'image_url', label: 'Image URL', synonyms: ['image_url', 'image url'] }
];

const CUSTOMER_EXPORT_COLUMNS = [
    'id', 'customer_code', 'name', 'email', 'phone', 'phone_number', 'alternate_phone',
    'company', 'business_name', 'contact_person', 'website', 'customer_type', 'gstin', 'tax_type',
    'pan', 'pan_number', 'place_of_supply', 'address', 'billing_address', 'shipping_address',
    'city', 'state', 'pincode', 'country', 'opening_balance', 'outstanding_balance', 'current_balance',
    'total_spent', 'credit_limit', 'store_credit', 'loyalty_points', 'due_days',
    'preferred_contact', 'reminder_enabled', 'branch_id', 'branch_name', 'status', 'notes',
    'created_at', 'updated_at'
];

const CUSTOMER_SYSTEM_FIELDS = [
    { key: 'name', label: 'Customer Name *', required: true, synonyms: ['name', 'customer name', 'customer_name', 'client', 'client name', 'company', 'company_name'] },
    { key: 'email', label: 'Email', synonyms: ['email', 'email address', 'email_address', 'mail'] },
    { key: 'phone', label: 'Phone', synonyms: ['phone', 'phone number', 'phone_number', 'mobile', 'mobile number', 'contact'] },
    { key: 'company', label: 'Company / Business', synonyms: ['company', 'company name', 'company_name', 'business', 'business name', 'business_name', 'organization'] },
    { key: 'gstin', label: 'GSTIN', synonyms: ['gstin', 'gst', 'gst number', 'tax identification number', 'tin'] },
    { key: 'city', label: 'City', synonyms: ['city', 'town', 'location', 'district'] },
    { key: 'outstanding_balance', label: 'Outstanding Balance', type: 'number', defaultNum: 0, synonyms: ['outstanding balance', 'balance', 'outstanding_balance', 'receivable', 'amount due'] },
    { key: 'loyalty_points', label: 'Loyalty Points', type: 'int', defaultNum: 0, synonyms: ['loyalty points', 'loyalty_points', 'points', 'pts', 'rewards'] },
    { key: 'customer_code', label: 'Customer Code', synonyms: ['customer_code', 'customer code'] },
    { key: 'phone_number', label: 'Phone Number (Alt Field)', synonyms: ['phone_number'] },
    { key: 'alternate_phone', label: 'Alternate Phone', synonyms: ['alternate_phone', 'alternate phone'] },
    { key: 'business_name', label: 'Business Name', synonyms: ['business_name', 'business name'] },
    { key: 'contact_person', label: 'Contact Person', synonyms: ['contact_person', 'contact person'] },
    { key: 'website', label: 'Website', synonyms: ['website', 'url'] },
    { key: 'customer_type', label: 'Customer Type', synonyms: ['customer_type', 'customer type'] },
    { key: 'tax_type', label: 'Tax Type', synonyms: ['tax_type', 'tax type'] },
    { key: 'pan', label: 'PAN', synonyms: ['pan', 'pan_number', 'pan number'] },
    { key: 'pan_number', label: 'PAN Number', synonyms: ['pan_number'] },
    { key: 'place_of_supply', label: 'Place of Supply', synonyms: ['place_of_supply', 'place of supply'] },
    { key: 'address', label: 'Address', synonyms: ['address'] },
    { key: 'billing_address', label: 'Billing Address', synonyms: ['billing_address', 'billing address'] },
    { key: 'shipping_address', label: 'Shipping Address', synonyms: ['shipping_address', 'shipping address'] },
    { key: 'state', label: 'State', synonyms: ['state'] },
    { key: 'pincode', label: 'Pincode', synonyms: ['pincode', 'pin', 'zip'] },
    { key: 'country', label: 'Country', synonyms: ['country'] },
    { key: 'opening_balance', label: 'Opening Balance', type: 'number', synonyms: ['opening_balance', 'opening balance'] },
    { key: 'current_balance', label: 'Current Balance', type: 'number', synonyms: ['current_balance', 'current balance'] },
    { key: 'total_spent', label: 'Total Spent', type: 'number', synonyms: ['total_spent', 'total spent'] },
    { key: 'credit_limit', label: 'Credit Limit', type: 'number', synonyms: ['credit_limit', 'credit limit'] },
    { key: 'store_credit', label: 'Store Credit', type: 'number', synonyms: ['store_credit', 'store credit'] },
    { key: 'due_days', label: 'Due Days', type: 'int', synonyms: ['due_days', 'due days'] },
    { key: 'preferred_contact', label: 'Preferred Contact', synonyms: ['preferred_contact', 'preferred contact'] },
    { key: 'reminder_enabled', label: 'Reminder Enabled', type: 'int', synonyms: ['reminder_enabled', 'reminder enabled'] },
    { key: 'branch_id', label: 'Branch ID', type: 'int', synonyms: ['branch_id', 'branch id'] },
    { key: 'branch_name', label: 'Branch Name', synonyms: ['branch_name', 'branch name'] },
    { key: 'status', label: 'Status', synonyms: ['status'] },
    { key: 'notes', label: 'Notes', synonyms: ['notes', 'note', 'remarks'] }
];

const SUPPLIER_EXPORT_COLUMNS = [
    'id', 'supplier_code', 'name', 'email', 'phone', 'alternate_phone',
    'company', 'contact_person', 'website', 'supplier_type', 'gstin', 'pan_number',
    'tax_type', 'place_of_supply', 'address', 'billing_address', 'shipping_address',
    'city', 'state', 'pincode', 'country', 'opening_balance', 'outstanding_balance',
    'total_purchased', 'credit_limit', 'payment_terms', 'bank_account_number',
    'ifsc_code', 'upi_id', 'documents', 'reminder_schedule', 'status',
    'created_at', 'updated_at'
];

const SUPPLIER_SYSTEM_FIELDS = [
    { key: 'name', label: 'Supplier Name *', required: true, synonyms: ['name', 'supplier name', 'supplier_name', 'vendor', 'vendor name', 'company', 'company_name'] },
    { key: 'email', label: 'Email', synonyms: ['email', 'email address', 'email_address', 'mail'] },
    { key: 'phone', label: 'Phone', synonyms: ['phone', 'phone number', 'phone_number', 'mobile', 'mobile number', 'contact'] },
    { key: 'company', label: 'Company', synonyms: ['company', 'company name', 'company_name', 'organization', 'firm'] },
    { key: 'gstin', label: 'GSTIN', synonyms: ['gstin', 'gst', 'gst number', 'tax identification number', 'tin'] },
    { key: 'city', label: 'City', synonyms: ['city', 'town', 'location', 'district'] },
    { key: 'outstanding_balance', label: 'Outstanding Balance', type: 'number', defaultNum: 0, synonyms: ['outstanding balance', 'balance', 'outstanding_balance', 'payable', 'amount due'] },
    { key: 'supplier_code', label: 'Supplier Code', synonyms: ['supplier_code', 'supplier code', 'vendor code'] },
    { key: 'contact_person', label: 'Contact Person', synonyms: ['contact_person', 'contact person'] },
    { key: 'alternate_phone', label: 'Alternate Phone', synonyms: ['alternate_phone', 'alternate phone'] },
    { key: 'website', label: 'Website', synonyms: ['website', 'url'] },
    { key: 'supplier_type', label: 'Supplier Type', synonyms: ['supplier_type', 'supplier type'] },
    { key: 'pan_number', label: 'PAN Number', synonyms: ['pan_number', 'pan'] },
    { key: 'tax_type', label: 'Tax Type', synonyms: ['tax_type', 'tax type'] },
    { key: 'place_of_supply', label: 'Place of Supply', synonyms: ['place_of_supply', 'place of supply'] },
    { key: 'address', label: 'Address', synonyms: ['address'] },
    { key: 'billing_address', label: 'Billing Address', synonyms: ['billing_address', 'billing address'] },
    { key: 'shipping_address', label: 'Shipping Address', synonyms: ['shipping_address', 'shipping address'] },
    { key: 'state', label: 'State', synonyms: ['state'] },
    { key: 'pincode', label: 'Pincode', synonyms: ['pincode', 'pin', 'zip'] },
    { key: 'country', label: 'Country', synonyms: ['country'] },
    { key: 'opening_balance', label: 'Opening Balance', type: 'number', synonyms: ['opening_balance', 'opening balance'] },
    { key: 'total_purchased', label: 'Total Purchased', type: 'number', synonyms: ['total_purchased', 'total purchased'] },
    { key: 'credit_limit', label: 'Credit Limit', type: 'number', synonyms: ['credit_limit', 'credit limit'] },
    { key: 'payment_terms', label: 'Payment Terms', synonyms: ['payment_terms', 'payment terms'] },
    { key: 'bank_account_number', label: 'Bank Account Number', synonyms: ['bank_account_number', 'bank account'] },
    { key: 'ifsc_code', label: 'IFSC Code', synonyms: ['ifsc_code', 'ifsc'] },
    { key: 'upi_id', label: 'UPI ID', synonyms: ['upi_id', 'upi'] },
    { key: 'documents', label: 'Documents (JSON)', synonyms: ['documents'] },
    { key: 'reminder_schedule', label: 'Reminder Schedule (JSON)', synonyms: ['reminder_schedule', 'reminder schedule'] },
    { key: 'status', label: 'Status', synonyms: ['status'] }
];

const PURCHASE_EXPORT_COLUMNS = [
    'id', 'purchase_number', 'purchase_type', 'purchase_date', 'due_date', 'doc_type',
    'status', 'supplier_name', 'supplier_gstin', 'billing_address', 'contact_number', 'warehouse_id',
    'purchase_by', 'payment_status', 'payment_mode', 'bank_account_id', 'paid_amount', 'advance_amount',
    'shipping_charge', 'round_off', 'place_of_supply', 'return_reason', 'subtotal', 'total_discount',
    'total_tax', 'grand_total', 'supplier_confirmation_status', 'confirmed_at', 'supplier_response_type',
    'supplier_status_message', 'expected_available_date', 'supplier_response_items', 'branch_id',
    'branch_name', 'items', 'created_at', 'updated_at'
];

const PURCHASE_SYSTEM_FIELDS = [
    { key: 'supplier_name', label: 'Supplier Name *', required: true, synonyms: ['supplier_name', 'supplier name', 'vendor', 'vendor name'] },
    { key: 'purchase_number', label: 'Purchase Number', synonyms: ['purchase_number', 'purchase no', 'po number', 'bill number'] },
    { key: 'purchase_date', label: 'Purchase Date', synonyms: ['purchase_date', 'purchase date', 'date'] },
    { key: 'due_date', label: 'Due Date', synonyms: ['due_date', 'due date'] },
    { key: 'doc_type', label: 'Doc Type (PO / BILL / RETURN)', synonyms: ['doc_type', 'doc type', 'type'] },
    { key: 'purchase_type', label: 'Purchase Type (GST / Non-GST)', synonyms: ['purchase_type', 'purchase type'] },
    { key: 'status', label: 'Status', synonyms: ['status'] },
    { key: 'supplier_gstin', label: 'Supplier GSTIN', synonyms: ['supplier_gstin', 'gstin'] },
    { key: 'billing_address', label: 'Billing Address', synonyms: ['billing_address', 'billing address', 'address'] },
    { key: 'contact_number', label: 'Contact Number', synonyms: ['contact_number', 'phone', 'contact'] },
    { key: 'warehouse_id', label: 'Warehouse ID', synonyms: ['warehouse_id', 'warehouse'] },
    { key: 'purchase_by', label: 'Purchase By', synonyms: ['purchase_by', 'purchase by'] },
    { key: 'payment_status', label: 'Payment Status', synonyms: ['payment_status', 'payment status'] },
    { key: 'payment_mode', label: 'Payment Mode', synonyms: ['payment_mode', 'payment mode'] },
    { key: 'bank_account_id', label: 'Bank Account ID', synonyms: ['bank_account_id', 'bank account'] },
    { key: 'paid_amount', label: 'Paid Amount', type: 'number', defaultNum: 0, synonyms: ['paid_amount', 'paid amount'] },
    { key: 'advance_amount', label: 'Advance Amount', type: 'number', defaultNum: 0, synonyms: ['advance_amount', 'advance amount'] },
    { key: 'shipping_charge', label: 'Shipping Charge', type: 'number', defaultNum: 0, synonyms: ['shipping_charge', 'shipping'] },
    { key: 'round_off', label: 'Round Off', type: 'number', defaultNum: 0, synonyms: ['round_off', 'round off'] },
    { key: 'place_of_supply', label: 'Place of Supply', synonyms: ['place_of_supply', 'place of supply'] },
    { key: 'return_reason', label: 'Return Reason', synonyms: ['return_reason', 'return reason'] },
    { key: 'subtotal', label: 'Subtotal', type: 'number', defaultNum: 0, synonyms: ['subtotal', 'sub total'] },
    { key: 'total_discount', label: 'Total Discount', type: 'number', defaultNum: 0, synonyms: ['total_discount', 'discount'] },
    { key: 'total_tax', label: 'Total Tax', type: 'number', defaultNum: 0, synonyms: ['total_tax', 'tax'] },
    { key: 'grand_total', label: 'Grand Total', type: 'number', defaultNum: 0, synonyms: ['grand_total', 'grand total', 'total'] },
    { key: 'supplier_confirmation_status', label: 'Supplier Confirmation', synonyms: ['supplier_confirmation_status'] },
    { key: 'confirmed_at', label: 'Confirmed At', synonyms: ['confirmed_at'] },
    { key: 'supplier_response_type', label: 'Supplier Response Type', synonyms: ['supplier_response_type'] },
    { key: 'supplier_status_message', label: 'Supplier Status Message', synonyms: ['supplier_status_message'] },
    { key: 'expected_available_date', label: 'Expected Available Date', synonyms: ['expected_available_date'] },
    { key: 'supplier_response_items', label: 'Supplier Response Items (JSON)', synonyms: ['supplier_response_items'] },
    { key: 'branch_id', label: 'Branch ID', type: 'int', synonyms: ['branch_id'] },
    { key: 'branch_name', label: 'Branch Name', synonyms: ['branch_name'] },
    { key: 'items', label: 'Line Items (JSON)', synonyms: ['items', 'line items'] }
];

const SALES_EXPORT_COLUMNS = [
    'id', 'invoice_number', 'client_name', 'client_email', 'amount', 'status',
    'due_date', 'items', 'client_gstin', 'billing_address', 'shipping_address',
    'tax_amount', 'total_amount', 'paid_amount', 'due_amount', 'bank_account_id',
    'discount_amount', 'round_off', 'payment_mode', 'invoice_type', 'tax_type',
    'sendToCustomerHistory', 'sendPurchaseHistoryToCustomer', 'customer_id',
    'existing_loyalty_points', 'loyalty_points_earned', 'loyalty_points_redeemed',
    'loyalty_discount_amount', 'remaining_loyalty_points', 'notes',
    'supplier_confirmation_status', 'confirmed_at', 'supplier_response_type',
    'supplier_status_message', 'expected_available_date', 'supplier_response_items',
    'AckNo', 'AckDt', 'Irn', 'SignedQRCode', 'branch_id', 'branch_name',
    'shop_name', 'shop_address', 'shop_phone', 'shop_email', 'shop_gstin',
    'store_credit_redeemed', 'showroom_promo_id', 'showroom_promo_name', 'showroom_promo_discount',
    'created_at', 'updated_at'
];

const SALES_SYSTEM_FIELDS = [
    { key: 'client_name', label: 'Client / Customer Name *', required: true, synonyms: ['client_name', 'customer_name', 'client name', 'customer name', 'client', 'customer'] },
    { key: 'invoice_number', label: 'Invoice Number', synonyms: ['invoice_number', 'invoice no', 'invoice #', 'bill no'] },
    { key: 'client_email', label: 'Client Email', synonyms: ['client_email', 'email', 'customer_email'] },
    { key: 'client_gstin', label: 'Client GSTIN', synonyms: ['client_gstin', 'gstin', 'customer_gstin'] },
    { key: 'status', label: 'Status', synonyms: ['status'] },
    { key: 'due_date', label: 'Due Date', synonyms: ['due_date', 'due date'] },
    { key: 'amount', label: 'Taxable Amount', type: 'number', defaultNum: 0, synonyms: ['amount', 'subtotal', 'taxable_amount'] },
    { key: 'tax_amount', label: 'Tax Amount', type: 'number', defaultNum: 0, synonyms: ['tax_amount', 'tax', 'gst'] },
    { key: 'discount_amount', label: 'Discount Amount', type: 'number', defaultNum: 0, synonyms: ['discount_amount', 'discount'] },
    { key: 'round_off', label: 'Round Off', type: 'number', defaultNum: 0, synonyms: ['round_off', 'round off'] },
    { key: 'total_amount', label: 'Total Amount', type: 'number', defaultNum: 0, synonyms: ['total_amount', 'grand_total', 'total'] },
    { key: 'paid_amount', label: 'Paid Amount', type: 'number', defaultNum: 0, synonyms: ['paid_amount', 'paid'] },
    { key: 'due_amount', label: 'Due Amount', type: 'number', defaultNum: 0, synonyms: ['due_amount', 'due', 'balance'] },
    { key: 'payment_mode', label: 'Payment Mode', synonyms: ['payment_mode', 'payment mode'] },
    { key: 'bank_account_id', label: 'Bank Account ID', synonyms: ['bank_account_id', 'bank account'] },
    { key: 'invoice_type', label: 'Invoice Type', synonyms: ['invoice_type', 'invoice type'] },
    { key: 'tax_type', label: 'Tax Type', synonyms: ['tax_type', 'tax type'] },
    { key: 'billing_address', label: 'Billing Address', synonyms: ['billing_address', 'billing address'] },
    { key: 'shipping_address', label: 'Shipping Address', synonyms: ['shipping_address', 'shipping address'] },
    { key: 'customer_id', label: 'Customer ID', type: 'int', synonyms: ['customer_id'] },
    { key: 'notes', label: 'Notes', synonyms: ['notes', 'note'] },
    { key: 'items', label: 'Line Items (JSON)', synonyms: ['items', 'line items'] },
    { key: 'sendToCustomerHistory', label: 'Send To Customer History', type: 'int', synonyms: ['sendtocustomerhistory'] },
    { key: 'sendPurchaseHistoryToCustomer', label: 'Send Purchase History', type: 'int', synonyms: ['sendpurchasehistorytocustomer'] },
    { key: 'existing_loyalty_points', label: 'Existing Loyalty Points', type: 'number', synonyms: ['existing_loyalty_points'] },
    { key: 'loyalty_points_earned', label: 'Loyalty Points Earned', type: 'number', synonyms: ['loyalty_points_earned'] },
    { key: 'loyalty_points_redeemed', label: 'Loyalty Points Redeemed', type: 'number', synonyms: ['loyalty_points_redeemed'] },
    { key: 'loyalty_discount_amount', label: 'Loyalty Discount Amount', type: 'number', synonyms: ['loyalty_discount_amount'] },
    { key: 'remaining_loyalty_points', label: 'Remaining Loyalty Points', type: 'number', synonyms: ['remaining_loyalty_points'] },
    { key: 'store_credit_redeemed', label: 'Store Credit Redeemed', type: 'number', synonyms: ['store_credit_redeemed'] },
    { key: 'branch_id', label: 'Branch ID', type: 'int', synonyms: ['branch_id'] },
    { key: 'branch_name', label: 'Branch Name', synonyms: ['branch_name'] },
    { key: 'shop_name', label: 'Shop Name', synonyms: ['shop_name'] },
    { key: 'shop_address', label: 'Shop Address', synonyms: ['shop_address'] },
    { key: 'shop_phone', label: 'Shop Phone', synonyms: ['shop_phone'] },
    { key: 'shop_email', label: 'Shop Email', synonyms: ['shop_email'] },
    { key: 'shop_gstin', label: 'Shop GSTIN', synonyms: ['shop_gstin'] },
    { key: 'AckNo', label: 'Ack No', synonyms: ['ackno'] },
    { key: 'AckDt', label: 'Ack Date', synonyms: ['ackdt'] },
    { key: 'Irn', label: 'IRN', synonyms: ['irn'] },
    { key: 'SignedQRCode', label: 'Signed QR Code', synonyms: ['signedqrcode'] },
    { key: 'showroom_promo_id', label: 'Showroom Promo ID', type: 'int', synonyms: ['showroom_promo_id'] },
    { key: 'showroom_promo_name', label: 'Showroom Promo Name', synonyms: ['showroom_promo_name'] },
    { key: 'showroom_promo_discount', label: 'Showroom Promo Discount', type: 'number', synonyms: ['showroom_promo_discount'] }
];

const STAFF_EXPORT_COLUMNS = [
    'id', 'employee_code', 'name', 'role', 'department', 'designation',
    'email', 'phone', 'salary', 'salary_type', 'status', 'hire_date', 'shift',
    'emergency_contact', 'bank_details', 'address', 'city', 'state', 'pincode',
    'pan_number', 'pf_number', 'esi_number', 'salary_structure', 'roles', 'permissions',
    'performance_rating', 'target_score', 'leave_balance', 'deduct_tds',
    'monthly_leave_quota', 'annual_bonus', 'annual_bonus_pct', 'weekly_off',
    'profile_photo', 'documents', 'notes', 'created_at', 'updated_at'
];

const STAFF_SYSTEM_FIELDS = [
    { key: 'name', label: 'Employee Name *', required: true, synonyms: ['name', 'employee_name', 'staff_name', 'full_name'] },
    { key: 'employee_code', label: 'Employee Code', synonyms: ['employee_code', 'emp_code', 'code'] },
    { key: 'role', label: 'Role', synonyms: ['role'] },
    { key: 'department', label: 'Department', synonyms: ['department', 'dept'] },
    { key: 'designation', label: 'Designation', synonyms: ['designation', 'title', 'position'] },
    { key: 'email', label: 'Email', synonyms: ['email', 'email_address'] },
    { key: 'phone', label: 'Phone', synonyms: ['phone', 'mobile', 'contact'] },
    { key: 'salary', label: 'Salary', type: 'number', defaultNum: 0, synonyms: ['salary', 'basic_salary', 'ctc'] },
    { key: 'salary_type', label: 'Salary Type', synonyms: ['salary_type'] },
    { key: 'status', label: 'Status', synonyms: ['status'] },
    { key: 'hire_date', label: 'Hire Date', synonyms: ['hire_date', 'joining_date', 'date_of_joining'] },
    { key: 'shift', label: 'Shift', synonyms: ['shift'] },
    { key: 'address', label: 'Address', synonyms: ['address'] },
    { key: 'city', label: 'City', synonyms: ['city'] },
    { key: 'state', label: 'State', synonyms: ['state'] },
    { key: 'pincode', label: 'Pincode', synonyms: ['pincode', 'zip'] },
    { key: 'pan_number', label: 'PAN Number', synonyms: ['pan_number', 'pan'] },
    { key: 'pf_number', label: 'PF Number', synonyms: ['pf_number', 'pf'] },
    { key: 'esi_number', label: 'ESI Number', synonyms: ['esi_number', 'esi'] },
    { key: 'emergency_contact', label: 'Emergency Contact', synonyms: ['emergency_contact'] },
    { key: 'bank_details', label: 'Bank Details (JSON)', synonyms: ['bank_details'] },
    { key: 'salary_structure', label: 'Salary Structure (JSON)', synonyms: ['salary_structure'] },
    { key: 'roles', label: 'Roles (JSON)', synonyms: ['roles'] },
    { key: 'permissions', label: 'Permissions (JSON)', synonyms: ['permissions'] },
    { key: 'performance_rating', label: 'Performance Rating', synonyms: ['performance_rating', 'rating'] },
    { key: 'target_score', label: 'Target Score', synonyms: ['target_score'] },
    { key: 'leave_balance', label: 'Leave Balance', synonyms: ['leave_balance'] },
    { key: 'deduct_tds', label: 'Deduct TDS', synonyms: ['deduct_tds'] },
    { key: 'monthly_leave_quota', label: 'Monthly Leave Quota', synonyms: ['monthly_leave_quota'] },
    { key: 'annual_bonus', label: 'Annual Bonus', synonyms: ['annual_bonus'] },
    { key: 'annual_bonus_pct', label: 'Annual Bonus %', type: 'number', synonyms: ['annual_bonus_pct'] },
    { key: 'weekly_off', label: 'Weekly Off', synonyms: ['weekly_off'] },
    { key: 'profile_photo', label: 'Profile Photo URL', synonyms: ['profile_photo'] },
    { key: 'documents', label: 'Documents (JSON)', synonyms: ['documents'] },
    { key: 'notes', label: 'Notes', synonyms: ['notes'] }
];

const BULK_MODULES = [
    {
        id: 'products',
        label: 'Products & Inventory',
        description: 'Import or download your complete product catalog, stock levels, HSN codes, and pricing.',
        icon: Package,
        accentColor: '#059669',
        accentGradient: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
        modalTitle: 'Product Bulk Import (CSV)',
        modalSubtitle: 'Upload products exported from Cliks or any spreadsheet matching the database columns.',
        entityPluralLabel: 'products',
        templateFilename: 'cliks_products_template.csv',
        exportFilenamePrefix: 'cliks_products_db',
        exportColumns: PRODUCT_EXPORT_COLUMNS,
        systemFields: PRODUCT_SYSTEM_FIELDS,
        previewColumns: [
            { key: 'name', label: 'Product Name *', bold: true },
            { key: 'sku', label: 'SKU' },
            { key: 'category', label: 'Category' },
            { key: 'quantity', label: 'Stock' },
            { key: 'purchase_price', label: 'Purchase Price', render: formatInr },
            { key: 'selling_price', label: 'Selling Price', bold: true, render: formatInr },
            { key: 'hsn_code', label: 'HSN' }
        ],
        sampleRows: [
            { name: 'Wireless Mouse', sku: 'WM-101', category: 'Electronics', quantity: 50, purchase_price: 450, selling_price: 799, hsn_code: '8471', gst_percentage: 18, unit: 'pcs' },
            { name: 'Mechanical Keyboard', sku: 'MK-202', category: 'Electronics', quantity: 25, purchase_price: 1800, selling_price: 2999, hsn_code: '8471', gst_percentage: 18, unit: 'pcs' }
        ],
        queryKeys: [['products']],
        exportFn: () => productsService.exportProducts(),
        importFn: (records) => productsService.importProducts({ products: records }),
        importFileFn: (file, columnMap, defaults) => productsService.importProductsFile(file, columnMap, defaults),
        getJobStatusFn: (jobId) => productsService.getImportJobStatus(jobId)
    },
    {
        id: 'customers',
        label: 'Customers (CRM)',
        description: 'Bulk upload customer profiles, GSTINs, billing addresses, balances, and loyalty points.',
        icon: Users,
        accentColor: '#7C3AED',
        accentGradient: 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)',
        modalTitle: 'Customer Bulk Import (CSV)',
        modalSubtitle: 'Upload customers exported from Cliks or any spreadsheet matching the database columns.',
        entityPluralLabel: 'customers',
        templateFilename: 'cliks_customers_template.csv',
        exportFilenamePrefix: 'cliks_customers_db',
        exportColumns: CUSTOMER_EXPORT_COLUMNS,
        systemFields: CUSTOMER_SYSTEM_FIELDS,
        previewColumns: [
            { key: 'name', label: 'Customer Name *', bold: true },
            { key: 'company', label: 'Company' },
            { key: 'phone', label: 'Phone' },
            { key: 'email', label: 'Email' },
            { key: 'gstin', label: 'GSTIN' },
            { key: 'city', label: 'City' },
            { key: 'outstanding_balance', label: 'Balance', render: formatInr }
        ],
        sampleRows: [
            { name: 'John Doe', email: 'john@example.com', phone: '+919988776655', company: 'Doe Enterprises', gstin: '27DDDDD4444D4Z4', city: 'Delhi', outstanding_balance: 12500, loyalty_points: 150, customer_type: 'wholesale', country: 'India' },
            { name: 'Meera Krishnan', email: 'meera@example.com', phone: '+919876543210', company: 'Krishnan Retail', gstin: '33AAAAA1111A1Z5', city: 'Chennai', outstanding_balance: 0, loyalty_points: 40, customer_type: 'retail', country: 'India' }
        ],
        queryKeys: [['customers']],
        exportFn: () => customerService.exportCustomers(),
        importFn: (records) => crmService.importCustomers({ customers: records })
    },
    {
        id: 'suppliers',
        label: 'Suppliers & Vendors',
        description: 'Import vendor contacts, bank/UPI details, GSTINs, and opening payable balances.',
        icon: Truck,
        accentColor: '#0284C7',
        accentGradient: 'linear-gradient(135deg, #0284C7 0%, #0369A1 100%)',
        modalTitle: 'Supplier Bulk Import (CSV)',
        modalSubtitle: 'Upload suppliers exported from Cliks or any spreadsheet matching the database columns.',
        entityPluralLabel: 'suppliers',
        templateFilename: 'cliks_suppliers_template.csv',
        exportFilenamePrefix: 'cliks_suppliers_db',
        exportColumns: SUPPLIER_EXPORT_COLUMNS,
        systemFields: SUPPLIER_SYSTEM_FIELDS,
        previewColumns: [
            { key: 'name', label: 'Supplier Name *', bold: true },
            { key: 'company', label: 'Company' },
            { key: 'phone', label: 'Phone' },
            { key: 'email', label: 'Email' },
            { key: 'gstin', label: 'GSTIN' },
            { key: 'city', label: 'City' },
            { key: 'outstanding_balance', label: 'Payable', render: formatInr }
        ],
        sampleRows: [
            { name: 'Zenith Distributors', email: 'zenith@example.com', phone: '+919811223344', company: 'Zenith Corp', gstin: '27BBBBB2222B1Z1', city: 'Mumbai', outstanding_balance: 24000, payment_terms: 'Net 30', country: 'India' },
            { name: 'Southern Packaging', email: 'sales@southpack.in', phone: '+919844556677', company: 'Southern Packaging Pvt Ltd', gstin: '33CCCCC3333C1Z2', city: 'Coimbatore', outstanding_balance: 0, payment_terms: 'Net 15', country: 'India' }
        ],
        queryKeys: [['suppliers']],
        exportFn: () => suppliersService.exportSuppliers(),
        importFn: (records) => suppliersService.importSuppliers({ suppliers: records })
    },
    {
        id: 'purchases',
        label: 'Purchase Bills & Orders',
        description: 'Import historical purchase bills, purchase orders, supplier totals, and tax records.',
        icon: ShoppingBag,
        accentColor: '#059669',
        accentGradient: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
        modalTitle: 'Purchases Bulk Import (CSV)',
        modalSubtitle: 'Upload purchases exported from Cliks or any spreadsheet matching the database columns.',
        entityPluralLabel: 'purchases',
        templateFilename: 'cliks_purchases_template.csv',
        exportFilenamePrefix: 'cliks_purchases_db',
        exportColumns: PURCHASE_EXPORT_COLUMNS,
        systemFields: PURCHASE_SYSTEM_FIELDS,
        previewColumns: [
            { key: 'purchase_number', label: 'Purchase #', bold: true },
            { key: 'supplier_name', label: 'Supplier Name *', bold: true },
            { key: 'doc_type', label: 'Type' },
            { key: 'purchase_date', label: 'Date' },
            { key: 'subtotal', label: 'Subtotal', render: formatInr },
            { key: 'total_tax', label: 'Tax', render: formatInr },
            { key: 'grand_total', label: 'Grand Total', bold: true, render: formatInr },
            { key: 'payment_status', label: 'Payment Status' }
        ],
        sampleRows: [
            { supplier_name: 'Zenith Distributors', purchase_number: 'PUR-1001', purchase_date: '2026-12-01', due_date: '2026-12-31', doc_type: 'BILL', purchase_type: 'GST', status: 'Approved', subtotal: 10000, total_tax: 1800, grand_total: 11800, payment_status: 'paid', payment_mode: 'Bank Transfer', warehouse_id: 'Main Godown' },
            { supplier_name: 'Acme Traders', purchase_number: 'PO-1002', purchase_date: '2026-12-02', due_date: '2026-12-17', doc_type: 'PO', purchase_type: 'GST', status: 'Pending', subtotal: 5000, total_tax: 900, grand_total: 5900, payment_status: 'pending', payment_mode: 'Cash', warehouse_id: 'Main Godown' }
        ],
        queryKeys: [['purchases']],
        exportFn: () => purchasesService.exportPurchases(),
        importFn: (records) => purchasesService.importPurchases({ purchases: records })
    },
    {
        id: 'sales',
        label: 'Sales Invoices',
        description: 'Import past sales invoices, GST/IRN metadata, payment modes, and due balances.',
        icon: FileText,
        accentColor: '#EC4899',
        accentGradient: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)',
        modalTitle: 'Sales Invoices Bulk Import (CSV)',
        modalSubtitle: 'Upload sales invoices exported from Cliks or any spreadsheet matching the database columns.',
        entityPluralLabel: 'sales invoices',
        templateFilename: 'cliks_sales_invoices_template.csv',
        exportFilenamePrefix: 'cliks_sales_invoices_db',
        exportColumns: SALES_EXPORT_COLUMNS,
        systemFields: SALES_SYSTEM_FIELDS,
        previewColumns: [
            { key: 'invoice_number', label: 'Invoice #', bold: true },
            { key: 'client_name', label: 'Client Name *', bold: true },
            { key: 'status', label: 'Status' },
            { key: 'amount', label: 'Amount', render: formatInr },
            { key: 'tax_amount', label: 'Tax', render: formatInr },
            { key: 'total_amount', label: 'Total', bold: true, render: formatInr },
            { key: 'paid_amount', label: 'Paid', render: formatInr },
            { key: 'due_amount', label: 'Due', render: formatInr }
        ],
        sampleRows: [
            { client_name: 'Alpha Retail Pvt Ltd', invoice_number: 'INV-1001', client_email: 'alpha@example.com', status: 'Paid', due_date: '2026-12-31', amount: 10000, tax_amount: 1800, total_amount: 11800, paid_amount: 11800, due_amount: 0, payment_mode: 'UPI', invoice_type: 'GST', tax_type: 'exclusive' },
            { client_name: 'Beta Enterprises', invoice_number: 'INV-1002', client_email: 'beta@example.com', status: 'Pending', due_date: '2026-12-20', amount: 5000, tax_amount: 900, total_amount: 5900, paid_amount: 0, due_amount: 5900, payment_mode: 'Bank Transfer', invoice_type: 'GST', tax_type: 'exclusive' }
        ],
        queryKeys: [['invoices'], ['billing']],
        exportFn: () => billingService.exportBilling(),
        importFn: (records) => billingService.importBilling({ invoices: records })
    },
    {
        id: 'staff',
        label: 'HR & Staff Employees',
        description: 'Onboard your team in bulk with employee codes, roles, departments, and salary details.',
        icon: UserCheck,
        accentColor: '#F59E0B',
        accentGradient: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
        modalTitle: 'HR Staff Bulk Import (CSV)',
        modalSubtitle: 'Upload staff employees exported from Cliks or any spreadsheet matching the database columns.',
        entityPluralLabel: 'staff employees',
        templateFilename: 'cliks_staff_template.csv',
        exportFilenamePrefix: 'cliks_staff_employees_db',
        exportColumns: STAFF_EXPORT_COLUMNS,
        systemFields: STAFF_SYSTEM_FIELDS,
        previewColumns: [
            { key: 'employee_code', label: 'Emp Code', bold: true },
            { key: 'name', label: 'Name *', bold: true },
            { key: 'department', label: 'Department' },
            { key: 'designation', label: 'Designation' },
            { key: 'email', label: 'Email' },
            { key: 'phone', label: 'Phone' },
            { key: 'salary', label: 'Salary', bold: true, render: formatInr },
            { key: 'status', label: 'Status' }
        ],
        sampleRows: [
            { employee_code: 'CLK-001', name: 'Arun Kumar', role: 'Manager', department: 'Operations', designation: 'Store Manager', email: 'arun@example.com', phone: '+919876543210', salary: 35000, salary_type: 'Monthly', status: 'active', hire_date: '2026-01-10', city: 'Chennai', state: 'Tamil Nadu' },
            { employee_code: 'CLK-002', name: 'Priya Nair', role: 'Accountant', department: 'Finance', designation: 'Senior Accountant', email: 'priya@example.com', phone: '+919988776655', salary: 28000, salary_type: 'Monthly', status: 'active', hire_date: '2026-02-15', city: 'Bengaluru', state: 'Karnataka' }
        ],
        queryKeys: [['employees']],
        exportFn: () => staffingService.exportStaff(),
        importFn: (records) => staffingService.importStaff({ staff: records })
    }
];

const DataImportExportSection = () => {
    const queryClient = useQueryClient();
    const [activeModule, setActiveModule] = useState(null);
    const [exportingId, setExportingId] = useState(null);
    const [backgroundJob, setBackgroundJob] = useState(null);

    useEffect(() => {
        if (!backgroundJob?.jobId || !backgroundJob?.getJobStatusFn) return;
        if (backgroundJob.status === 'completed' || backgroundJob.status === 'failed') return;

        const timer = setInterval(async () => {
            try {
                const next = await backgroundJob.getJobStatusFn(backgroundJob.jobId);
                setBackgroundJob((prev) => (prev ? { ...prev, ...next } : null));
                if (next?.status === 'completed') {
                    clearInterval(timer);
                    (backgroundJob.queryKeys || []).forEach((qk) => {
                        queryClient.invalidateQueries({ queryKey: qk });
                    });
                } else if (next?.status === 'failed') {
                    clearInterval(timer);
                }
            } catch (_) {}
        }, 2000);

        return () => clearInterval(timer);
    }, [backgroundJob?.jobId, backgroundJob?.status, queryClient]);

    const importMutation = useMutation({
        mutationFn: async ({ moduleConfig, records }) => moduleConfig.importFn(records),
        onSuccess: (res, { moduleConfig }) => {
            moduleConfig.queryKeys.forEach((qk) => {
                queryClient.invalidateQueries({ queryKey: qk });
            });
            alert(res?.message || `${moduleConfig.label} imported successfully!`);
        },
        onError: (err, { moduleConfig }) => {
            alert(err?.response?.data?.message || err?.message || `Failed to import ${moduleConfig.entityPluralLabel}.`);
        }
    });

    const handleDownload = async (mod) => {
        try {
            setExportingId(mod.id);
            const exported = await mod.exportFn();
            const rows = Array.isArray(exported)
                ? exported
                : (Array.isArray(exported?.data) ? exported.data : []);
            if (rows.length === 0) {
                alert(`No ${mod.entityPluralLabel} found in your database to download.`);
                return;
            }
            downloadRecordsAsCsv(rows, mod.exportColumns, mod.exportFilenamePrefix);
        } catch (err) {
            console.error(`${mod.id} export failed:`, err);
            alert(err?.response?.data?.message || err?.message || `Failed to download ${mod.entityPluralLabel}.`);
        } finally {
            setExportingId(null);
        }
    };

    return (
        <>
            <div style={{
                background: 'var(--bg-surface)',
                borderRadius: '12px',
                border: '1px solid var(--border)',
                marginBottom: '2rem',
                overflow: 'hidden',
                boxShadow: 'var(--shadow-sm)'
            }}>
                <div style={{
                    padding: '1.25rem 1.5rem',
                    borderBottom: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    background: 'var(--bg-body)'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <Database size={20} className="text-primary" style={{ color: 'var(--primary)' }} />
                        <div>
                            <h2 style={{ fontSize: '1.1rem', fontWeight: 600, margin: 0 }}>
                                Data Migration &amp; Bulk Import (CSV)
                            </h2>
                            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '0.15rem 0 0' }}>
                                One-time setup hub to bulk import or download backups across all business modules.
                            </p>
                        </div>
                    </div>
                    {backgroundJob && (
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '0.45rem 0.85rem',
                            borderRadius: '999px',
                            background: backgroundJob.status === 'failed' ? '#FEF2F2' : '#ECFDF5',
                            border: `1px solid ${backgroundJob.status === 'failed' ? '#FECACA' : '#A7F3D0'}`,
                            color: backgroundJob.status === 'failed' ? '#B91C1C' : '#065F46',
                            fontSize: '0.78rem',
                            fontWeight: 700
                        }}>
                            {backgroundJob.status !== 'completed' && backgroundJob.status !== 'failed' && (
                                <Loader2 size={14} className="animate-spin" />
                            )}
                            <span>
                                {backgroundJob.status === 'completed'
                                    ? `Background import finished: ${(backgroundJob.insertedRows || 0).toLocaleString()} ${backgroundJob.label} imported`
                                    : backgroundJob.status === 'failed'
                                        ? `Background import failed: ${backgroundJob.error || 'Error'}`
                                        : `Importing ${backgroundJob.label}: ${(backgroundJob.processedRows || 0).toLocaleString()} rows processed...`}
                            </span>
                        </div>
                    )}
                </div>

                <div style={{ padding: '0 1.5rem' }}>
                    {BULK_MODULES.map((mod, idx) => {
                        const Icon = mod.icon;
                        const isLast = idx === BULK_MODULES.length - 1;
                        const isExporting = exportingId === mod.id;

                        return (
                            <div
                                key={mod.id}
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: '1rem',
                                    padding: '1.15rem 0',
                                    borderBottom: isLast ? 'none' : '1px solid var(--border)'
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flex: 1, minWidth: '240px' }}>
                                    <div style={{
                                        width: '38px',
                                        height: '38px',
                                        borderRadius: '10px',
                                        background: `${mod.accentColor}15`,
                                        color: mod.accentColor,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        flexShrink: 0
                                    }}>
                                        <Icon size={18} />
                                    </div>
                                    <div>
                                        <div style={{ fontWeight: 600, fontSize: '0.95rem', marginBottom: '0.2rem' }}>
                                            {mod.label}
                                        </div>
                                        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                                            {mod.description}
                                        </div>
                                    </div>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexShrink: 0 }}>
                                    <button
                                        type="button"
                                        onClick={() => handleDownload(mod)}
                                        disabled={isExporting}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            padding: '0.5rem 0.9rem',
                                            borderRadius: '8px',
                                            border: '1px solid var(--border)',
                                            background: 'var(--bg-body)',
                                            color: 'var(--text-primary)',
                                            fontSize: '0.82rem',
                                            fontWeight: 600,
                                            cursor: isExporting ? 'not-allowed' : 'pointer',
                                            opacity: isExporting ? 0.7 : 1
                                        }}
                                    >
                                        {isExporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                                        {isExporting ? 'Exporting...' : 'Download (CSV)'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActiveModule(mod)}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            padding: '0.5rem 0.95rem',
                                            borderRadius: '8px',
                                            border: 'none',
                                            background: mod.accentGradient,
                                            color: '#FFFFFF',
                                            fontSize: '0.82rem',
                                            fontWeight: 700,
                                            cursor: 'pointer'
                                        }}
                                    >
                                        <Upload size={14} />
                                        Bulk Import (CSV)
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {activeModule && (
                <CsvBulkImportModal
                    isOpen={Boolean(activeModule)}
                    onClose={() => setActiveModule(null)}
                    title={activeModule.modalTitle}
                    subtitle={activeModule.modalSubtitle}
                    accentColor={activeModule.accentColor}
                    accentGradient={activeModule.accentGradient}
                    systemFields={activeModule.systemFields}
                    previewColumns={activeModule.previewColumns}
                    sampleRows={activeModule.sampleRows}
                    templateFilename={activeModule.templateFilename}
                    entityPluralLabel={activeModule.entityPluralLabel}
                    isImporting={importMutation.isPending}
                    onImport={(records) =>
                        importMutation.mutateAsync({ moduleConfig: activeModule, records })
                    }
                    onImportFile={activeModule.importFileFn}
                    getImportJobStatus={activeModule.getJobStatusFn}
                    onBackgroundJobStarted={(job) => {
                        setBackgroundJob({
                            ...job,
                            label: activeModule.entityPluralLabel,
                            queryKeys: activeModule.queryKeys,
                            getJobStatusFn: activeModule.getJobStatusFn
                        });
                    }}
                />
            )}
        </>
    );
};

export default DataImportExportSection;
