import React, { useState, useEffect, useMemo} from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { applyTableFilters } from '../utils/filterUtils';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { warehouseService, stockService, settingsService, productsService } from '../services';
import { apiClient } from '../api/client';
import FilterableTableHead from '../components/FilterableTableHead';
import StockMovementHistory from '../components/StockMovementHistory';
import { getPlanLimit } from '../utils/subscriptionUtils';
import {
    Warehouse as WarehouseIcon,
    Plus,
    Search,
    MapPin,
    User,
    Phone,
    Mail,
    Layers,
    ArrowRightLeft,
    FileText,
    CheckCircle2,
    Clock,
    X,
    DollarSign,
    BarChart3,
    PercentCircle,
    Activity,
    Sliders,
    Truck,
    Folder,
    Trash2,
    Printer
} from 'lucide-react';
import '../App.css';
import { useCurrency, useAuth } from '../context';

export const BNX_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@bnxmail\.com$/i;

export const INDIAN_STATES = [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
    'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
    'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
    'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
    'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
    'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir',
    'Ladakh', 'Lakshadweep', 'Puducherry'
];

export const validateBnxEmail = (email) => {
    if (!email || !email.trim()) return null;
    if (!BNX_EMAIL_REGEX.test(email.trim())) {
        return "Please enter a valid BNXMail address (e.g., name@bnxmail.com)";
    }
    return null;
};

const BusinessWarehouse = () => {
    const navigate = useNavigate();
    const { formatCurrency } = useCurrency();
    const { selectedPlan, user } = useAuth();
    const activePlan = selectedPlan || user?.tier || 'Free Plan';
    const warehouseLimit = Math.min(1, getPlanLimit(activePlan, 'warehouses'));
    const isStarterPlan = (selectedPlan || user?.tier) === 'Starter Plan';
    const queryClient = useQueryClient();
    const [searchParams] = useSearchParams();

    // Fetch customization settings dynamically to enforce master configurations
    const { data: userSettings, isLoading: isLoadingSettings } = useQuery({
        queryKey: ['settings'],
        queryFn: settingsService.getSettings,
        refetchOnWindowFocus: false
    });
    const activeConfig = userSettings?.data || userSettings || {};

    const [isActivatingGodown, setIsActivatingGodown] = useState(false);
    const handleQuickActivateGodown = async () => {
        setIsActivatingGodown(true);
        try {
            await settingsService.updateSettings({ ...activeConfig, godown: true });
            await queryClient.invalidateQueries({ queryKey: ['settings'] });
        } catch (err) {
            console.error('Failed to activate godown module', err);
            window.location.href = '/customization';
        } finally {
            setIsActivatingGodown(false);
        }
    };

    const [activeTab, setActiveTab] = useState('profiles');
    const [colFilters, setColFilters] = React.useState({}); // 'profiles', 'stock', 'operations', 'transfers'

    useEffect(() => {
        const q = searchParams.get('q') || searchParams.get('warehouseName');
        if (q) {
            setActiveTab('profiles');
            setColFilters(prev => ({ ...prev, name: q }));
        }
    }, [searchParams]);

    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isInwardModalOpen, setIsInwardModalOpen] = useState(false);
    const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
    const [receivingTransferId, setReceivingTransferId] = useState(null);
    const [receiveForm, setReceiveForm] = useState({ rack_number: '', shelf_number: '', bin_number: '', zone: '' });
    const [confirmingDeleteId, setConfirmingDeleteId] = useState(null);
    const [locallyDeletedIds, setLocallyDeletedIds] = useState([]);
    const [editingWarehouse, setEditingWarehouse] = useState(null);
    const [editWarehouseForm, setEditWarehouseForm] = useState({});
    const [selectedStock, setSelectedStock] = useState(null);
    const [viewingInwardReceipt, setViewingInwardReceipt] = useState(null);

    // Warehouse Card Actions State: Add New Product & View List
    const [isAddProductModalOpen, setIsAddProductModalOpen] = useState(false);
    const [targetWarehouseForProduct, setTargetWarehouseForProduct] = useState(null);
    const [newWarehouseProduct, setNewWarehouseProduct] = useState({
        name: '',
        sku: '',
        category: 'General',
        unit: 'PCS',
        quantity: 10,
        purchase_price: 0,
        selling_price: 0,
        barcode: '',
        hsn_code: '',
        zone: 'Zone A',
        rack_number: '',
        shelf_number: '',
        bin_number: ''
    });

    const [isViewListModalOpen, setIsViewListModalOpen] = useState(false);
    const [targetWarehouseForList, setTargetWarehouseForList] = useState(null);
    const [viewListSearch, setViewListSearch] = useState('');
    const [locationFilter, setLocationFilter] = useState('all');

    // Live Warehouses database via useQuery
    const { data: dbWarehouses = [], isLoading: isLoadingWarehouses } = useQuery({
        queryKey: ['warehouses'],
        queryFn: () => warehouseService.getWarehouses()
    });

    // Live Stocks database via useQuery
    const { data: dbStocks = [] } = useQuery({
        queryKey: ['stocks'],
        queryFn: () => stockService.getStocks()
    });

    // Fetch Live Registered Products
    const { data: dbProducts = [] } = useQuery({
        queryKey: ['products'],
        queryFn: () => productsService.getProducts()
    });

    // Live Transfers database via useQuery
    const { data: reportsData } = useQuery({
        queryKey: ['warehouseReports'],
        queryFn: () => apiClient.get('/warehouses/reports').then(res => res.data.data || res.data)
    });


    const createWarehouseMutation = useMutation({
        mutationFn: (data) => warehouseService.createWarehouse(data),
        onSuccess: async (res) => {
            const created = res?.data || res;
            if (created && created.id) {
                queryClient.setQueryData(['warehouses'], (old) => {
                    if (!Array.isArray(old)) return [created];
                    return [...old, created];
                });
            }
            await queryClient.invalidateQueries({ queryKey: ['warehouses'] });
            await queryClient.refetchQueries({ queryKey: ['warehouses'] });
            alert('New Physical Warehouse Profile successfully created!');
            setNewWarehouse({
                warehouse_code: '',
                warehouse_name: '',
                warehouse_type: 'godown',
                address: '',
                city: '',
                state: '',
                pincode: '',
                contact_person: '',
                phone_number: '',
                email: ''
            });
            setIsCreateModalOpen(false);
        }
    });

    const deleteWarehouseMutation = useMutation({
        mutationFn: (id) => warehouseService.deleteWarehouse(id),
        onMutate: async (deletedId) => {
            // Zero-latency optimistic native React state repainting!
            await queryClient.cancelQueries({ queryKey: ['warehouses'] });
            setLocallyDeletedIds(prev => [...prev, String(deletedId)]);
            queryClient.setQueryData(['warehouses'], (old) => {
                if (!Array.isArray(old)) return old;
                return old.filter(w => String(w.id) !== String(deletedId));
            });
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['warehouses'] });
            await queryClient.refetchQueries({ queryKey: ['warehouses'] });
        },
        onError: (err) => {
            if (err?.response?.status === 404) {
                queryClient.invalidateQueries({ queryKey: ['warehouses'] });
                return;
            }
            console.error('[Warehouse Delete Error]', err);
            const msg = err?.response?.data?.message || err?.message || 'Action failed. Some active stock entries or transaction logs may still exist for this facility.';
            alert(msg);
            // Reset optimistic state to restore UI if API failed
            setLocallyDeletedIds(prev => prev.filter(id => id !== String(confirmingDeleteId)));
            queryClient.invalidateQueries({ queryKey: ['warehouses'] });
        }
    });

    const updateWarehouseMutation = useMutation({
        mutationFn: ({ id, data }) => warehouseService.updateWarehouse ? warehouseService.updateWarehouse(id, data) : Promise.resolve({ success: true }),
        onMutate: async ({ id, data }) => {
            // Optimistic update for zero-latency instant rendering
            await queryClient.cancelQueries({ queryKey: ['warehouses'] });
            const previousWarehouses = queryClient.getQueryData(['warehouses']);

            queryClient.setQueryData(['warehouses'], (old) => {
                if (!Array.isArray(old)) return old;
                return old.map(w => {
                    if (String(w.id) === String(id)) {
                        return {
                            ...w,
                            ...data,
                            name: data.name || data.warehouse_name || w.name,
                            code: data.code || data.warehouse_code || w.code,
                            type: data.type || data.warehouse_type || w.type
                        };
                    }
                    return w;
                });
            });

            return { previousWarehouses };
        },
        onError: (err, variables, context) => {
            console.error('[Warehouse Update Error]', err);
            if (context?.previousWarehouses) {
                queryClient.setQueryData(['warehouses'], context.previousWarehouses);
            }
            alert('Failed to update warehouse. Please try again.');
        },
        onSuccess: async (res, variables) => {
            const updatedItem = res?.data || res;
            if (updatedItem && updatedItem.id) {
                queryClient.setQueryData(['warehouses'], (old) => {
                    if (!Array.isArray(old)) return old;
                    return old.map(w => String(w.id) === String(updatedItem.id) ? { ...w, ...updatedItem } : w);
                });
            }
            await queryClient.invalidateQueries({ queryKey: ['warehouses'] });
            await queryClient.refetchQueries({ queryKey: ['warehouses'] });
            setEditingWarehouse(null);
            alert('Warehouse profile updated!');
        }
    });

    const warehouses = dbWarehouses
        .filter(w => !locallyDeletedIds.includes(String(w.id)))
        .filter(w => {
            if (isStarterPlan) {
                const wName = (w.name || w.warehouse_name || '').toUpperCase().trim();
                const wCode = (w.code || w.warehouse_code || '').toUpperCase().trim();
                return wName !== 'GENERAL' && wCode !== 'WH-GEN-01';
            }
            return true;
        })
        .map(w => ({
            warehouse_id: w.is_main_store ? 'MAIN-STORE' : `WH-0${w.id}`,
            id: w.id,
            warehouse_code: w.code || (w.is_main_store ? 'MAIN-STORE' : `WH-${w.id}`),
            warehouse_name: w.name || (w.is_main_store ? 'Main Store' : 'Warehouse'),
            warehouse_type: w.type || (w.is_main_store ? 'store' : 'godown'),
            warehouse_status: w.status || 'active',
            is_main_store: Boolean(w.is_main_store),
            total_items: Number(w.total_items || 0),
            total_quantity: Number(w.total_quantity || 0),
            total_value: Number(w.total_value || 0),
            address: w.address || (w.is_main_store ? 'Primary Retail Store' : 'Unspecified'),
            city: w.city || 'N/A',
            state: w.state || '',
            pincode: w.pincode || '',
            contact_person: w.contact_person || 'Not Assigned',
            phone_number: w.phone_number || '',
            email: w.email || '',
            total_capacity: w.total_capacity || 10000,
            capacity_utilization: w.capacity_utilization || '0%'
        }))
        .sort((a, b) => (a.is_main_store === b.is_main_store ? 0 : (a.is_main_store ? -1 : 1)));

    // Stateful Warehouse Stock Database mapped from live DB Stocks
    const whStocks = React.useMemo(() => {
        const validWarehouseIds = new Set(warehouses.map(w => String(w.id)));
        const dbTransfers = reportsData?.transfers || [];
        const activeTransfers = dbTransfers.filter(t => 
            (t.status === 'In Transit' || t.status === 'Pending' || t.status === 'Dispatched') &&
            (validWarehouseIds.has(String(t.from_warehouse_id)) && validWarehouseIds.has(String(t.to_warehouse_id)))
        );

        // Map existing stock rows
        const baseRows = dbStocks.map(s => {
            const product = dbProducts.find(p => p.sku === s.sku || p.name === s.name) || {};
            let warehouseName = s.location || s.warehouse || 'General';

            const cleanVal = (v) => {
                if (v === null || v === undefined) return '';
                const str = String(v).trim();
                if (str === 'N/A' || str === 'null' || str === 'undefined' || str === '-' || str === 'Standard Zone') return '';
                return str;
            };

            let locRack = '';
            if (s.location) {
                if (s.location.includes('(')) {
                    const parts = s.location.split('(');
                    warehouseName = parts[0].trim();
                    locRack = cleanVal(parts[1].replace(')', '').trim());
                } else {
                    warehouseName = s.location;
                }
            }

            if (!warehouseName || warehouseName.trim().toLowerCase() === 'unassigned' || warehouseName.trim().toLowerCase() === 'null') {
                warehouseName = 'General';
            }

            const rackNumber = cleanVal(s.rack_number) || cleanVal(product.rack_number) || locRack;
            const shelfNumber = cleanVal(s.shelf_number) || cleanVal(product.shelf_number);
            const binNumber = cleanVal(s.bin_number) || cleanVal(product.bin_number);
            const zoneName = cleanVal(s.zone) || cleanVal(product.zone) || cleanVal(s.storage_zone) || (rackNumber || shelfNumber || binNumber ? 'Zone A' : '');

            const current_stock = parseFloat(s.quantity) || 0;
            const average_cost = parseFloat(s.unit_price) || 0;
            
            // Resolve warehouse ID for this stock row
            const matchedWh = warehouses.find(w => 
                (w.warehouse_name && w.warehouse_name.toLowerCase() === warehouseName.toLowerCase()) ||
                (w.warehouse_code && w.warehouse_code.toLowerCase() === warehouseName.toLowerCase()) ||
                String(w.id) === String(s.warehouse_id || s.warehouse)
            );
            const whId = matchedWh ? String(matchedWh.id) : null;

            // In Transit OUT: Stock dispatched FROM this warehouse that is currently on the way
            const in_transit_out = activeTransfers
                .filter(t => {
                    const isProdMatch = (t.product_name && s.name && t.product_name.toLowerCase() === s.name.toLowerCase()) ||
                                        (t.sku && s.sku && t.sku.toLowerCase() === s.sku.toLowerCase()) ||
                                        String(t.stock_id) === String(s.id);
                    const matchesFrom = (whId && String(t.from_warehouse_id) === whId) ||
                                        (t.from_warehouse_name && warehouseName && t.from_warehouse_name.toLowerCase() === warehouseName.toLowerCase());
                    return isProdMatch && matchesFrom;
                })
                .reduce((sum, t) => sum + (parseFloat(t.quantity) || 0), 0);

            // In Transit IN: Stock dispatched TO this warehouse that has not yet been received
            const in_transit_in = activeTransfers
                .filter(t => {
                    const isProdMatch = (t.product_name && s.name && t.product_name.toLowerCase() === s.name.toLowerCase()) ||
                                        (t.sku && s.sku && t.sku.toLowerCase() === s.sku.toLowerCase()) ||
                                        String(t.stock_id) === String(s.id);
                    const matchesTo = (whId && String(t.to_warehouse_id) === whId) ||
                                      (t.to_warehouse_name && warehouseName && t.to_warehouse_name.toLowerCase() === warehouseName.toLowerCase());
                    return isProdMatch && matchesTo;
                })
                .reduce((sum, t) => sum + (parseFloat(t.quantity) || 0), 0);

            const in_transit = in_transit_out + in_transit_in;

            return {
                wh_stock_id: `WHS-${s.id}`,
                id: s.id,
                product_id: s.sku || `PROD-${s.id}`,
                product_name: s.name || 'Unknown Product',
                warehouse_name: warehouseName,
                warehouse_id: whId,
                current_stock: current_stock,
                reserved_stock: s.reserved_stock || 0,
                damaged_stock: product.damaged_stock ?? s.damaged_qty ?? s.damaged_stock ?? s.damagedQuantity ?? s.damaged ?? s.broken_stock ?? 0,
                damaged_qty: product.damaged_stock ?? s.damaged_qty ?? s.damaged_stock ?? s.damagedQuantity ?? s.damaged ?? s.broken_stock ?? 0,
                damaged: product.damaged_stock ?? s.damaged_qty ?? s.damaged_stock ?? s.damagedQuantity ?? s.damaged ?? s.broken_stock ?? 0,
                expired_stock: product.expired_stock || 0,
                in_transit_stock: in_transit,
                in_transit: in_transit,
                in_transit_out,
                in_transit_in,
                rack_number: rackNumber,
                shelf_number: shelfNumber,
                bin_number: binNumber,
                zone: zoneName || 'Zone A',
                warehouse_stock_value: current_stock * average_cost,
                valuation: current_stock * average_cost
            };
        });

        return baseRows;
    }, [dbStocks, dbProducts, reportsData?.transfers, warehouses]);

    // Stateful Stock Transfer Database mapped from live DB warehouse transfers
    const dbTransfers = reportsData?.transfers || [];
    const uniqueTransfers = useMemo(() => {
        const list = [];
        const seen = new Set();
        for (const t of dbTransfers) {
            const key = t.id != null ? String(t.id) : null;
            if (key) {
                if (seen.has(key)) continue;
                seen.add(key);
            }
            list.push(t);
        }
        return list;
    }, [dbTransfers]);

    const transfers = uniqueTransfers.map((t, idx) => {
        const fromWH = warehouses.find(w => w.id === t.from_warehouse_id) || { warehouse_name: t.from_warehouse_name || 'Facility' };
        const toWH = warehouses.find(w => w.id === t.to_warehouse_id) || { warehouse_name: t.to_warehouse_name || 'Branch' };
        const product = dbStocks.find(s => String(s.id) === String(t.stock_id)) || { name: t.product_name || 'Unknown' };

        return {
            transfer_id: `TRF-${t.id || (idx + 100)}`,
            id: t.id,
            from_warehouse_id: t.from_warehouse_id,
            to_warehouse_id: t.to_warehouse_id,
            source_warehouse: fromWH.warehouse_name,
            destination_warehouse: toWH.warehouse_name,
            product_name: t.product_name || product.name,
            transfer_quantity: t.quantity || 0,
            transfer_status: t.status || 'Pending',
            dispatch_date: t.created_at ? t.created_at.split('T')[0] : new Date().toISOString().split('T')[0],
            received_date: t.received_at ? t.received_at.split('T')[0] : 'N/A',
            carrier_name: t.carrier_name || 'N/A',
            tracking_number: t.tracking_number || t.reference || 'N/A'
        };
    });

    // Goods Inward (Receivings) Logs from actual backend transactions
    const dbInwards = reportsData?.inwards || [];
    const defaultWarehouse = warehouses.find(w => w.is_primary || w.id === 1) || warehouses[0] || { warehouse_name: 'Main Godown' };
    const defaultWhName = defaultWarehouse.warehouse_name || 'Main Godown';

    const uniqueInwards = useMemo(() => {
        const list = [];
        const seen = new Set();
        for (const inw of dbInwards) {
            const key = inw.id != null ? String(inw.id) : null;
            if (key) {
                if (seen.has(key)) continue;
                seen.add(key);
            }
            list.push(inw);
        }
        return list;
    }, [dbInwards]);

    const inwards = uniqueInwards.map((inw) => {
        let resolvedWhName = inw.warehouse_name || inw.destination_warehouse?.name || inw.destination_warehouse_name;
        if (!resolvedWhName || resolvedWhName === 'Not Configured') {
            const matchedWh = warehouses.find(w => 
                String(w.id) === String(inw.warehouse_id || inw.destination_warehouse_id) || 
                (w.warehouse_code && String(w.warehouse_code).toLowerCase() === String(inw.warehouse_id || inw.destination_warehouse_id).toLowerCase()) ||
                (w.warehouse_name && String(w.warehouse_name).toLowerCase() === String(inw.warehouse_id || inw.destination_warehouse_id).toLowerCase())
            );
            if (matchedWh) {
                resolvedWhName = matchedWh.warehouse_name;
            } else {
                resolvedWhName = defaultWhName;
            }
        }

        const staffName = (inw.received_by && inw.received_by !== 'Staff') 
            ? inw.received_by 
            : (inw.staff_name || user?.name || user?.username || 'Authorized Staff');

        const resolvedZone = inw.zone || inw.storage_zone || inw.location_zone || 'Zone A';

        return {
            inward_id: `INW-${inw.id}`,
            purchase_id: inw.purchase_bill_ref || 'N/A',
            product_name: inw.product_name || 'Unknown Item',
            received_quantity: inw.quantity || 0,
            received_by: staffName,
            staff_name: staffName,
            inward_date: inw.created_at ? inw.created_at.split('T')[0] : 'N/A',
            warehouse_name: resolvedWhName || defaultWhName,
            destination_warehouse: { name: resolvedWhName || defaultWhName },
            zone: resolvedZone,
            storage_zone: resolvedZone
        };
    });

    // Form states
    const [newWarehouse, setNewWarehouse] = useState({
        warehouse_code: '',
        warehouse_name: '',
        warehouse_type: 'godown',
        total_capacity: '10000',
        address: '',
        city: '',
        state: '',
        pincode: '',
        contact_person: '',
        phone_number: '',
        email: ''
    });

    const [warehouseEmailError, setWarehouseEmailError] = useState('');

    const [newInward, setNewInward] = useState({
        purchase_id: '',
        stock_id: '',
        received_quantity: 0,
        received_by: '',
        staff_name: '',
        warehouse_id: '',
        destination_warehouse_id: '',
        warehouse_name: '',
        zone: 'Zone A'
    });

    const [newTransfer, setNewTransfer] = useState({
        source_warehouse_id: '',
        destination_warehouse_id: '',
        stock_id: '',
        transfer_quantity: 0,
        carrier_name: '',
        tracking_number: ''
    });

    // Live Stock History Query for selected stock item
    const { data: rawStockHistory = [] } = useQuery({
        queryKey: ['stockHistory', selectedStock?.id],
        queryFn: () => stockService.getStockHistory(selectedStock?.id),
        enabled: !!selectedStock?.id,
        staleTime: 0
    });

    const inwardProductsList = React.useMemo(() => {
        const list = [];
        const seenKeys = new Set();

        const getKeys = (item) => {
            const keys = [];
            const sku = item?.sku ? String(item.sku).trim().toLowerCase() : '';
            const name = item?.name ? String(item.name).trim().toLowerCase() : '';
            if (sku && sku !== 'n/a') {
                keys.push(`sku:${sku}`);
            }
            if (name) {
                keys.push(`name:${name}`);
            }
            return keys;
        };

        const safeProds = Array.isArray(dbProducts) ? dbProducts : [];
        const safeStocks = Array.isArray(dbStocks) ? dbStocks : [];

        // 1. Process master products from dbProducts (deduplicating against already seen)
        safeProds.forEach(p => {
            if (!p || (!p.id && !p.name && !p.sku)) return;
            const keys = getKeys(p);
            const isDuplicate = keys.length > 0 ? keys.some(k => seenKeys.has(k)) : seenKeys.has(`id:${p.id}`);
            if (!isDuplicate) {
                keys.forEach(k => seenKeys.add(k));
                if (p.id != null) seenKeys.add(`id:${p.id}`);

                // Find matching live stock entry to get accurate stock level and target stock ID
                const matchedStock = safeStocks.find(s => {
                    const sSku = s?.sku ? String(s.sku).trim().toLowerCase() : '';
                    const sName = s?.name ? String(s.name).trim().toLowerCase() : '';
                    const pSku = p?.sku ? String(p.sku).trim().toLowerCase() : '';
                    const pName = p?.name ? String(p.name).trim().toLowerCase() : '';

                    return (pSku && sSku && pSku !== 'n/a' && pSku === sSku) ||
                           (pName && sName && pName === sName) ||
                           String(s?.id) === String(p?.id);
                });

                // Compute latest accurate quantity: live stock if positive/available, otherwise catalog quantity
                const finalQty = (matchedStock?.quantity != null && Number(matchedStock.quantity) > 0)
                    ? Number(matchedStock.quantity)
                    : Number(p.quantity || 0);

                const finalId = matchedStock?.id != null ? matchedStock.id : p.id;

                list.push({
                    id: finalId,
                    name: p.name || matchedStock?.name || `Product #${p.id}`,
                    sku: p.sku || matchedStock?.sku || 'N/A',
                    quantity: finalQty
                });
            }
        });

        // 2. Add remaining stock items from dbStocks not present in dbProducts
        safeStocks.forEach(s => {
            if (!s || (!s.id && !s.name && !s.sku)) return;
            const keys = getKeys(s);
            const isDuplicate = keys.length > 0 ? keys.some(k => seenKeys.has(k)) : seenKeys.has(`id:${s.id}`);
            if (!isDuplicate) {
                keys.forEach(k => seenKeys.add(k));
                if (s.id != null) seenKeys.add(`id:${s.id}`);
                list.push({
                    id: s.id,
                    name: s.name || `Stock #${s.id}`,
                    sku: s.sku || 'N/A',
                    quantity: Number(s.quantity || 0)
                });
            }
        });

        // Sort alphabetically by product name for consistent and clean selection
        return list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }, [dbProducts, dbStocks]);

    const resetInwardForm = React.useCallback(() => {
        const defaultProduct = inwardProductsList.length > 0 ? inwardProductsList[0] : null;
        const defaultWh = dbWarehouses.length > 0 ? dbWarehouses[0] : null;
        const defaultStaff = user?.name || user?.username || 'Authorized Staff';
        setNewInward({
            purchase_id: '',
            stock_id: defaultProduct ? defaultProduct.id.toString() : '',
            received_quantity: '',
            received_by: defaultStaff,
            staff_name: defaultStaff,
            warehouse_id: defaultWh ? defaultWh.id.toString() : '',
            destination_warehouse_id: defaultWh ? defaultWh.id.toString() : '',
            warehouse_name: defaultWh ? (defaultWh.name || defaultWh.warehouse_name || 'Main Godown') : 'Main Godown',
            zone: 'Zone A'
        });
    }, [inwardProductsList, dbWarehouses, user]);

    // Set default select values when database lists load
    useEffect(() => {
        const timer = setTimeout(() => {
            if (inwardProductsList.length > 0 && (!newInward.stock_id || !inwardProductsList.some(p => String(p.id) === String(newInward.stock_id)))) {
                setNewInward(prev => ({ ...prev, stock_id: inwardProductsList[0].id.toString() }));
            }
            if (dbWarehouses.length > 0 && (!newInward.warehouse_id || !newInward.destination_warehouse_id)) {
                const initialWh = dbWarehouses[0];
                setNewInward(prev => ({ 
                    ...prev, 
                    warehouse_id: initialWh.id.toString(),
                    destination_warehouse_id: initialWh.id.toString(),
                    warehouse_name: initialWh.name || initialWh.warehouse_name || 'Main Godown'
                }));
            }
            if (!newInward.received_by && (user?.name || user?.username)) {
                const defaultStaff = user?.name || user?.username || 'Authorized Staff';
                setNewInward(prev => ({ ...prev, received_by: defaultStaff, staff_name: defaultStaff }));
            }
            if (dbStocks.length > 0 && !newTransfer.stock_id) {
                setNewTransfer(prev => ({ ...prev, stock_id: dbStocks[0].id.toString() }));
            }
            if (dbWarehouses.length > 0 && !newTransfer.source_warehouse_id) {
                setNewTransfer(prev => ({ ...prev, source_warehouse_id: dbWarehouses[0].id.toString() }));
            }
            if (dbWarehouses.length > 1 && !newTransfer.destination_warehouse_id) {
                setNewTransfer(prev => ({ ...prev, destination_warehouse_id: dbWarehouses[1].id.toString() }));
            }
        }, 0);
        return () => clearTimeout(timer);
    }, [inwardProductsList, dbStocks, dbWarehouses, newInward.stock_id, newInward.warehouse_id, newInward.destination_warehouse_id, newInward.received_by, user, newTransfer.stock_id, newTransfer.source_warehouse_id, newTransfer.destination_warehouse_id]);

    const warehouseAssignedProducts = React.useMemo(() => {
        if (!targetWarehouseForList) return [];

        const targetId = String(targetWarehouseForList.id || '').toLowerCase().trim();
        const targetCode = String(targetWarehouseForList.warehouse_code || targetWarehouseForList.code || '').toLowerCase().trim();
        const targetName = String(targetWarehouseForList.warehouse_name || targetWarehouseForList.name || '').toLowerCase().trim();

        const isMatchWh = (val) => {
            if (!val) return false;
            const str = String(val).toLowerCase().trim();
            if (!str) return false;
            if (targetId && (str === targetId || str === `wh-0${targetId}` || str === `wh-${targetId}`)) return true;
            if (targetCode && (str === targetCode || targetCode.includes(str) || str.includes(targetCode))) return true;
            if (targetName && (str === targetName || targetName.includes(str) || str.includes(targetName))) return true;
            return false;
        };

        const resultList = [];
        const processedKeys = new Set();

        const safeStocks = Array.isArray(dbStocks) ? dbStocks : [];
        const safeProds = Array.isArray(dbProducts) ? dbProducts : [];

        // 1. Build a map of live stocks for target warehouse from dbStocks
        const stockMap = new Map();
        safeStocks.forEach(s => {
            if (!s) return;
            const loc = s.location || s.warehouse || s.warehouse_name || s.warehouse_id || '';
            if (isMatchWh(loc)) {
                const key = String(s.sku || s.name || '').toLowerCase().trim();
                if (key) {
                    const qty = parseFloat(s.quantity) || 0;
                    const price = parseFloat(s.unit_price || s.cost_price || 0);
                    const existing = stockMap.get(key);
                    if (existing) {
                        existing.quantity += qty;
                    } else {
                        stockMap.set(key, {
                            id: `stk-${s.id}`,
                            name: s.name || 'Unnamed Stock Item',
                            sku: s.sku || `STK-${s.id}`,
                            category: s.category || 'Stock Item',
                            quantity: qty,
                            unit: s.unit || 'PCS',
                            purchase_price: price,
                            selling_price: price,
                            barcode: s.barcode || 'N/A',
                            hsn_code: s.hsn_code || 'N/A'
                        });
                    }
                }
            }
        });

        // 2. Process catalog products from dbProducts
        safeProds.forEach(p => {
            if (!p) return;
            const pWh = p.warehouse_id || p.warehouse || p.location || '';
            const key = String(p.sku || p.name || '').toLowerCase().trim();
            const stockEntry = stockMap.get(key);
            const matchesWarehouse = isMatchWh(pWh);

            if (matchesWarehouse || stockEntry) {
                if (key && !processedKeys.has(key)) {
                    processedKeys.add(key);
                    // Live quantity from stock table takes priority if a stock record exists for this warehouse
                    const finalQty = stockEntry ? stockEntry.quantity : (matchesWarehouse ? (parseFloat(p.quantity) || 0) : 0);

                    resultList.push({
                        id: p.id,
                        name: p.name || 'Unnamed Product',
                        sku: p.sku || `PROD-${p.id}`,
                        category: p.category || 'General',
                        quantity: finalQty,
                        unit: p.unit || 'PCS',
                        purchase_price: parseFloat(p.purchase_price) || 0,
                        selling_price: parseFloat(p.selling_price) || 0,
                        barcode: p.barcode || 'N/A',
                        hsn_code: p.hsn_code || 'N/A'
                    });
                }
            }
        });

        // 3. Add any warehouse stock items that were not in catalog products
        stockMap.forEach((stockObj, key) => {
            if (!processedKeys.has(key)) {
                processedKeys.add(key);
                resultList.push(stockObj);
            }
        });

        return resultList;
    }, [targetWarehouseForList, dbProducts, dbStocks]);

    const handleOpenAddProduct = (wh) => {
        setTargetWarehouseForProduct(wh);
        setNewWarehouseProduct({
            name: '',
            sku: '',
            category: 'General',
            unit: 'PCS',
            quantity: 10,
            purchase_price: 0,
            selling_price: 0,
            barcode: '',
            hsn_code: '',
            zone: 'Zone A',
            rack_number: '',
            shelf_number: '',
            bin_number: ''
        });
        setIsAddProductModalOpen(true);
    };

    const handleCreateWarehouseProductSubmit = async (e) => {
        e.preventDefault();
        if (!newWarehouseProduct.name || !targetWarehouseForProduct) return;

        try {
            const targetIdStr = String(targetWarehouseForProduct.id || targetWarehouseForProduct.warehouse_code);
            const targetName = targetWarehouseForProduct.warehouse_name;
            const targetCode = targetWarehouseForProduct.warehouse_code;

            await productsService.createProduct({
                ...newWarehouseProduct,
                warehouse_id: targetIdStr,
                zone: newWarehouseProduct.zone || 'Zone A',
                rack_number: newWarehouseProduct.rack_number || null,
                shelf_number: newWarehouseProduct.shelf_number || null,
                bin_number: newWarehouseProduct.bin_number || null
            });

            try {
                await stockService.createStock({
                    name: newWarehouseProduct.name,
                    sku: newWarehouseProduct.sku,
                    category: newWarehouseProduct.category,
                    unit: newWarehouseProduct.unit,
                    quantity: parseFloat(newWarehouseProduct.quantity) || 0,
                    unit_price: parseFloat(newWarehouseProduct.purchase_price) || 0,
                    cost_price: parseFloat(newWarehouseProduct.purchase_price) || 0,
                    location: targetName,
                    warehouse: targetCode,
                    warehouse_id: targetIdStr,
                    zone: newWarehouseProduct.zone || 'Zone A',
                    rack_number: newWarehouseProduct.rack_number || null,
                    shelf_number: newWarehouseProduct.shelf_number || null,
                    bin_number: newWarehouseProduct.bin_number || null,
                    hsn_code: newWarehouseProduct.hsn_code || null,
                    supplier_name: 'Direct Inward'
                });
            } catch (stErr) {
                console.warn('[Warehouse Product Stock creation warning]', stErr);
            }

            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['products'] }),
                queryClient.invalidateQueries({ queryKey: ['stocks'] }),
                queryClient.invalidateQueries({ queryKey: ['warehouses'] }),
                queryClient.invalidateQueries({ queryKey: ['warehouseReports'] }),
                queryClient.refetchQueries({ queryKey: ['products'] }),
                queryClient.refetchQueries({ queryKey: ['stocks'] }),
                queryClient.refetchQueries({ queryKey: ['warehouses'] }),
                queryClient.refetchQueries({ queryKey: ['warehouseReports'] })
            ]);

            alert(`New product "${newWarehouseProduct.name}" successfully created and saved in ${targetName}!`);
            setIsAddProductModalOpen(false);
        } catch (err) {
            console.error('[Warehouse Product Creation Error]', err);
            alert(err.message || 'Failed to create product for warehouse.');
        }
    };

    const handleOpenViewList = (wh) => {
        setTargetWarehouseForList(wh);
        setViewListSearch('');
        setIsViewListModalOpen(true);
    };

    const handleCreateWarehouse = (e) => {
        e.preventDefault();

        const activePlan = selectedPlan || user?.tier || 'Starter Plan';
        const maxWarehouses = (activePlan === 'Elite Suite') ? 10 : (activePlan === 'Growth Plan' ? 3 : 0);

        if (maxWarehouses === 0) {
            alert("Starter Plan does not include warehouse access (0 Warehouses). Upgrade to Growth Plan for up to 3 warehouses.");
            return;
        }

        if (warehouses.length >= maxWarehouses) {
            alert(`You have reached the maximum limit of ${maxWarehouses} warehouses for ${activePlan}. Upgrade your subscription plan for additional warehouse capacity.`);
            return;
        }

        const name = (newWarehouse.warehouse_name || '').trim();
        if (!name || name.length < 2) {
            alert("Warehouse Name must be at least 2 characters.");
            return;
        }

        const code = (newWarehouse.warehouse_code || '').trim().toUpperCase();
        if (!code) {
            alert("Warehouse Code is required.");
            return;
        }

        // Enforce 10-digit mobile number formatting rule
        const cleanPhone = (newWarehouse.phone_number || '').trim();
        if (!cleanPhone || !/^\d{10}$/.test(cleanPhone)) {
            alert("Contact Mobile No must strictly be a valid 10-digit phone number.");
            return;
        }

        const cleanPin = (newWarehouse.pincode || '').trim();
        if (!cleanPin || !/^\d{6}$/.test(cleanPin)) {
            alert("Pincode must strictly be a valid 6-digit postal code.");
            return;
        }

        const cleanCity = (newWarehouse.city || '').trim();
        if (!cleanCity || !/^[a-zA-Z\s.-]{2,50}$/.test(cleanCity)) {
            alert("Please enter a valid City name (at least 2 letters).");
            return;
        }

        const cleanState = (newWarehouse.state || '').trim();
        if (!cleanState || !INDIAN_STATES.some(s => s.toLowerCase() === cleanState.toLowerCase())) {
            alert("Please select a valid Indian State / UT.");
            return;
        }

        const emailErr = validateBnxEmail(newWarehouse.email);
        if (emailErr) {
            setWarehouseEmailError(emailErr);
            alert(emailErr);
            return;
        }
        setWarehouseEmailError('');

        const totalCap = parseInt(newWarehouse.total_capacity, 10);
        if (isNaN(totalCap) || totalCap <= 0) {
            alert("Total Storage Capacity must be a positive number.");
            return;
        }

        const payload = {
            name: name,
            code: code,
            type: newWarehouse.warehouse_type || 'godown',
            total_capacity: totalCap,
            address: (newWarehouse.address || '').trim(),
            city: (newWarehouse.city || '').trim(),
            state: (newWarehouse.state || '').trim(),
            pincode: cleanPin,
            contact_person: (newWarehouse.contact_person || '').trim(),
            phone_number: cleanPhone,
            email: (newWarehouse.email || '').trim().toLowerCase()
        };
        createWarehouseMutation.mutate(payload);
    };

    const handleEditWarehouseSubmit = (e) => {
        e.preventDefault();

        const name = (editWarehouseForm.warehouse_name || editWarehouseForm.name || '').trim();
        if (!name || name.length < 2) {
            alert("Warehouse Name must be at least 2 characters.");
            return;
        }

        const code = (editWarehouseForm.warehouse_code || editWarehouseForm.code || '').trim().toUpperCase();
        if (!code) {
            alert("Warehouse Code is required.");
            return;
        }

        const cleanPhone = (editWarehouseForm.phone_number || '').trim();
        if (!cleanPhone || !/^\d{10}$/.test(cleanPhone)) {
            alert("Contact Mobile No must strictly be a valid 10-digit phone number.");
            return;
        }

        const cleanPin = (editWarehouseForm.pincode || '').trim();
        if (!cleanPin || !/^\d{6}$/.test(cleanPin)) {
            alert("Pincode must strictly be a valid 6-digit postal code.");
            return;
        }

        const cleanCity = (editWarehouseForm.city || '').trim();
        if (!cleanCity || !/^[a-zA-Z\s.-]{2,50}$/.test(cleanCity)) {
            alert("Please enter a valid City name (at least 2 letters).");
            return;
        }

        const cleanState = (editWarehouseForm.state || '').trim();
        if (!cleanState || !INDIAN_STATES.some(s => s.toLowerCase() === cleanState.toLowerCase())) {
            alert("Please select a valid Indian State / UT.");
            return;
        }

        const cleanEmail = (editWarehouseForm.email || '').trim().toLowerCase();
        if (cleanEmail && !BNX_EMAIL_REGEX.test(cleanEmail)) {
            alert("Please enter a valid BNXMail address (e.g., name@bnxmail.com).");
            return;
        }

        const totalCap = parseInt(editWarehouseForm.total_capacity, 10);
        if (isNaN(totalCap) || totalCap <= 0) {
            alert("Total Storage Capacity must be a positive number.");
            return;
        }

        updateWarehouseMutation.mutate({
            id: editingWarehouse,
            data: {
                name: name,
                warehouse_name: name,
                code: code,
                warehouse_code: code,
                type: editWarehouseForm.warehouse_type || editWarehouseForm.type || 'godown',
                warehouse_type: editWarehouseForm.warehouse_type || editWarehouseForm.type || 'godown',
                total_capacity: totalCap,
                address: (editWarehouseForm.address || '').trim(),
                city: (editWarehouseForm.city || '').trim(),
                state: (editWarehouseForm.state || '').trim(),
                pincode: cleanPin,
                contact_person: (editWarehouseForm.contact_person || '').trim(),
                phone_number: cleanPhone,
                email: cleanEmail
            }
        });
    };

    const createInwardMutation = useMutation({
        mutationFn: (data) => apiClient.patch(`/stock/${data.stock_id}/adjust-quantity`, {
            delta: data.quantity,
            purchase_bill_ref: data.purchase_bill_ref,
            received_by: data.received_by,
            staff_name: data.staff_name,
            warehouse_id: data.warehouse_id,
            destination_warehouse_id: data.destination_warehouse_id,
            warehouse_name: data.warehouse_name,
            zone: data.zone,
            storage_zone: data.zone
        }),
        onSuccess: async (_res, variables) => {
            const matchedProd = inwardProductsList.find(p => String(p.id) === String(variables.stock_id));
            const newInwardEntry = {
                id: Date.now(),
                purchase_id: variables.purchase_bill_ref || 'DIRECT',
                product_name: matchedProd?.name || `Product #${variables.stock_id}`,
                received_quantity: variables.quantity,
                received_by: variables.received_by || variables.staff_name || user?.name || 'Authorized Staff',
                warehouse_name: variables.warehouse_name || 'Main Godown',
                created_at: new Date().toISOString()
            };
            queryClient.setQueryData(['warehouseReports'], (old) => {
                if (!old) return { inwards: [newInwardEntry] };
                return { ...old, inwards: [newInwardEntry, ...(old.inwards || [])] };
            });
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['stocks'] }),
                queryClient.invalidateQueries({ queryKey: ['warehouseReports'] }),
                queryClient.invalidateQueries({ queryKey: ['stockHistory'] }),
                queryClient.invalidateQueries({ queryKey: ['stock-history'] }),
                queryClient.invalidateQueries({ queryKey: ['products'] }),
                queryClient.invalidateQueries({ queryKey: ['warehouses'] }),
                queryClient.refetchQueries({ queryKey: ['stocks'] }),
                queryClient.refetchQueries({ queryKey: ['warehouseReports'] }),
                queryClient.refetchQueries({ queryKey: ['warehouses'] })
            ]);
            alert(`Goods Inward receipt logged! Allocated to ${newInward.warehouse_name || 'Warehouse'} (${newInward.zone || 'Zone A'}). Warehouse inventory adjusted automatically.`);
            resetInwardForm();
            setIsInwardModalOpen(false);
        }
    });

    const handleLogInward = (e) => {
        e.preventDefault();
        const rawWhId = newInward.destination_warehouse_id || newInward.warehouse_id || (warehouses.length > 0 ? warehouses[0].id : null);
        const parsedWhId = rawWhId != null && !isNaN(parseInt(rawWhId)) ? parseInt(rawWhId) : rawWhId;
        const matchedWh = warehouses.find(w => String(w.id) === String(parsedWhId));
        const finalWhName = newInward.warehouse_name || matchedWh?.warehouse_name || 'Main Godown';
        const finalStaff = newInward.received_by || newInward.staff_name || user?.name || user?.username || 'Authorized Staff';
        const finalZone = newInward.zone ? newInward.zone.trim() : 'Zone A';

        createInwardMutation.mutate({
            stock_id: parseInt(newInward.stock_id),
            quantity: parseInt(newInward.received_quantity),
            purchase_bill_ref: newInward.purchase_id,
            received_by: finalStaff,
            staff_name: finalStaff,
            warehouse_id: parsedWhId,
            destination_warehouse_id: parsedWhId,
            warehouse_name: finalWhName,
            zone: finalZone,
            storage_zone: finalZone
        });
    };

    const createTransferMutation = useMutation({
        mutationFn: (data) => apiClient.post(`/warehouses/${data.from_warehouse_id}/transfers`, data),
        onSuccess: async (_res, variables) => {
            const matchedProd = inwardProductsList.find(p => String(p.id) === String(variables.stock_id));
            const newInwardEntry = {
                id: Date.now(),
                purchase_id: variables.purchase_bill_ref || 'DIRECT',
                product_name: matchedProd?.name || `Product #${variables.stock_id}`,
                received_quantity: variables.quantity,
                received_by: variables.received_by || variables.staff_name || user?.name || 'Authorized Staff',
                warehouse_name: variables.warehouse_name || 'Main Godown',
                created_at: new Date().toISOString()
            };
            queryClient.setQueryData(['warehouseReports'], (old) => {
                if (!old) return { inwards: [newInwardEntry] };
                return { ...old, inwards: [newInwardEntry, ...(old.inwards || [])] };
            });
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['warehouseReports'] }),
                queryClient.invalidateQueries({ queryKey: ['stocks'] }),
                queryClient.invalidateQueries({ queryKey: ['products'] }),
                queryClient.invalidateQueries({ queryKey: ['warehouses'] }),
                queryClient.refetchQueries({ queryKey: ['warehouseReports'] }),
                queryClient.refetchQueries({ queryKey: ['stocks'] }),
                queryClient.refetchQueries({ queryKey: ['warehouses'] })
            ]);
            alert('Stock Transfer Order dispatched! Marked in-transit across branches.');
            setIsTransferModalOpen(false);
            setNewTransfer({
                source_warehouse_id: '',
                destination_warehouse_id: '',
                stock_id: '',
                transfer_quantity: 0,
                carrier_name: '',
                tracking_number: ''
            });
        },
        onError: (err) => alert(err?.response?.data?.message || 'Failed to dispatch transfer')
    });

    const handleSaveTransfer = (e) => {
        e.preventDefault();
        if (!newTransfer.stock_id) {
            alert('Please select a product to transfer.');
            return;
        }
        if (String(newTransfer.source_warehouse_id) === String(newTransfer.destination_warehouse_id)) {
            alert('Source and destination locations must be different.');
            return;
        }
        createTransferMutation.mutate({
            from_warehouse_id: newTransfer.source_warehouse_id,
            to_warehouse_id: newTransfer.destination_warehouse_id,
            stock_id: newTransfer.stock_id,
            quantity: parseFloat(newTransfer.transfer_quantity) || 0,
            carrier_name: newTransfer.carrier_name,
            tracking_number: newTransfer.tracking_number,
            reference: newTransfer.tracking_number || `TRF-${Date.now().toString().slice(-6)}`
        });
    };

    // Transfer Reception Mutation
    const receiveTransferMutation = useMutation({
        mutationFn: (data) => apiClient.put(`/warehouses/transfers/${data.transferId}/receive`, {
            rack_number: data.rack_number,
            shelf_number: data.shelf_number,
            bin_number: data.bin_number,
            zone: data.zone
        }),
        onSuccess: async (_res, variables) => {
            const matchedProd = inwardProductsList.find(p => String(p.id) === String(variables.stock_id));
            const newInwardEntry = {
                id: Date.now(),
                purchase_id: variables.purchase_bill_ref || 'DIRECT',
                product_name: matchedProd?.name || `Product #${variables.stock_id}`,
                received_quantity: variables.quantity,
                received_by: variables.received_by || variables.staff_name || user?.name || 'Authorized Staff',
                warehouse_name: variables.warehouse_name || 'Main Godown',
                created_at: new Date().toISOString()
            };
            queryClient.setQueryData(['warehouseReports'], (old) => {
                if (!old) return { inwards: [newInwardEntry] };
                return { ...old, inwards: [newInwardEntry, ...(old.inwards || [])] };
            });
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['warehouseReports'] }),
                queryClient.invalidateQueries({ queryKey: ['stocks'] }),
                queryClient.invalidateQueries({ queryKey: ['products'] }),
                queryClient.invalidateQueries({ queryKey: ['warehouses'] }),
                queryClient.refetchQueries({ queryKey: ['warehouseReports'] }),
                queryClient.refetchQueries({ queryKey: ['stocks'] }),
                queryClient.refetchQueries({ queryKey: ['warehouses'] })
            ]);
            setReceivingTransferId(null);
            setReceiveForm({ rack_number: '', shelf_number: '', bin_number: '', zone: '' });
            alert('Transfer received! Stock successfully added to destination warehouse.');
        },
        onError: (err) => alert(err?.response?.data?.message || 'Failed to receive transfer')
    });

    const handleCompleteTransfer = (e) => {
        e.preventDefault();
        if (!receivingTransferId) return;
        const id = receivingTransferId.replace('TRF-', '');
        receiveTransferMutation.mutate({
            transferId: id,
            rack_number: receiveForm.rack_number,
            shelf_number: receiveForm.shelf_number,
            bin_number: receiveForm.bin_number,
            zone: receiveForm.zone
        });
    };

    if (!isLoadingSettings && activeConfig.godown === false) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', minHeight: '500px', background: '#F8FAFC', fontFamily: "'Inter', sans-serif", padding: '2rem' }}>
                <div style={{ background: 'white', border: '1px solid #E2E8F0', padding: '3rem', borderRadius: '24px', maxWidth: '500px', textAlign: 'center', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05), 0 10px 10px -5px rgba(0,0,0,0.04)' }}>
                    <div style={{ width: '80px', height: '80px', borderRadius: '24px', background: '#FDF2F8', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#EC4899', margin: '0 auto 1.5rem', boxShadow: '0 8px 16px rgba(236, 72, 153, 0.1)' }}>
                        <WarehouseIcon size={40} style={{ color: '#EC4899' }} />
                    </div>
                    <h2 style={{ fontSize: '1.5rem', fontWeight: '850', color: '#0F172A', marginBottom: '0.75rem', letterSpacing: '-0.02em' }}>Multi-Warehouse Management Locked</h2>
                    <p style={{ color: '#64748B', fontSize: '0.9rem', lineHeight: '1.6', marginBottom: '2rem', fontWeight: '500' }}>
                        The Godowns, Locations, and Logistics module is currently disabled. You can activate this feature instantly from your advanced personalization control panel to start managing bulk godowns and transfers.
                    </p>
                    <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
                        <button
                            disabled={isActivatingGodown}
                            onClick={handleQuickActivateGodown}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '0.5rem',
                                padding: '0.75rem 1.5rem', borderRadius: '12px',
                                background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', color: 'white', border: 'none',
                                fontWeight: '800', cursor: isActivatingGodown ? 'not-allowed' : 'pointer', fontSize: '0.85rem',
                                boxShadow: '0 8px 16px rgba(236, 72, 153, 0.2)',
                                opacity: isActivatingGodown ? 0.7 : 1
                            }}
                        >
                            <Sliders size={16} /> {isActivatingGodown ? 'Activating Godowns...' : 'Enable Godown Links'}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const totalWarehouseValue = whStocks.reduce((sum, s) => sum + s.warehouse_stock_value, 0);

    return (
        <div style={{ padding: '1.25rem 2rem', background: '#F8FAFC', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', fontFamily: "'Inter', sans-serif" }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1.5rem' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem' }}>
                        <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', boxShadow: '0 8px 16px rgba(236, 72, 153, 0.2)' }}>
                            <WarehouseIcon size={20} />
                        </div>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: '850', color: '#0F172A', margin: 0, letterSpacing: '-0.02em' }}>Warehouse, Godowns & Logistics</h1>
                    </div>
                    <p style={{ color: '#64748B', fontSize: '0.85rem', fontWeight: '500', margin: 0 }}>Manage multiple physical godowns, branch storage facilities, inter-warehouse transfers, rack zones, and inward receipts.</p>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button
                        onClick={() => {
                            resetInwardForm();
                            setIsInwardModalOpen(true);
                        }}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1rem', borderRadius: '10px', background: 'white', color: '#EC4899', border: '1px solid #FCE7F3', fontWeight: '750', fontSize: '0.85rem', cursor: 'pointer' }}
                    >
                        <Truck size={15} /> Goods Inward Receiving
                    </button>
                </div>
            </div>

            {/* Warehouse Quick Summary Metrics */}
            {/* Modern Warehouse Accent Stats Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.25rem', marginBottom: '1.5rem' }}>
                {[
                    { label: 'Active Godown Facilities', value: `${warehouses.length} Active`, icon: WarehouseIcon, color: '#EC4899', bg: '#FDF2F8' },
                    { label: 'Multi-Warehouse Worth', value: formatCurrency(totalWarehouseValue), icon: DollarSign, color: '#10B981', bg: '#ECFDF5' },
                    { 
                        label: 'Active Shipments', 
                        value: `${transfers.filter(t => 
                            (t.transfer_status === 'Pending' || t.transfer_status === 'In Transit') &&
                            warehouses.some(w => String(w.id) === String(t.from_warehouse_id)) &&
                            warehouses.some(w => String(w.id) === String(t.to_warehouse_id))
                        ).length} In Transit`, 
                        icon: Truck, 
                        color: '#F59E0B', 
                        bg: '#FEF3C7' 
                    },
                    { label: 'Inward Receipts Audited', value: `${inwards.length} Records`, icon: FileText, color: '#8B5CF6', bg: '#F5F3FF' }
                ].map((stat, idx) => (
                    <div key={idx} className="stat-card" style={{ background: 'white', padding: '1.5rem', borderRadius: '20px', border: '1px solid #E2E8F0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)', cursor: 'default', position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                        {/* Decorative background watermark */}
                        <div style={{ position: 'absolute', right: '-10px', bottom: '-10px', opacity: 0.06, color: stat.color, transform: 'rotate(-15deg)' }}>
                            <stat.icon size={70} />
                        </div>

                        <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: stat.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: stat.color, marginBottom: '1rem', position: 'relative', zIndex: 1 }}>
                            <stat.icon size={20} />
                        </div>

                        <h3 style={{ fontSize: '1.65rem', fontWeight: '900', color: '#0F172A', letterSpacing: '-0.03em', margin: '0 0 0.25rem 0', position: 'relative', zIndex: 1 }}>{stat.value}</h3>
                        <p style={{ fontSize: '0.75rem', fontWeight: '800', color: '#64748B', margin: 0, textTransform: 'uppercase', letterSpacing: '0.02em', position: 'relative', zIndex: 1 }}>{stat.label}</p>

                        {/* Colored bottom border accent */}
                        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '4px', background: stat.color, opacity: 0.7 }} />
                    </div>
                ))}
            </div>

            {/* Section tabs */}
            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    {[
                        { id: 'profiles', label: 'Store & Warehouse Locations', icon: WarehouseIcon, gradient: 'linear-gradient(135deg, #EC4899 0%, #BE185D 100%)', shadowColor: 'rgba(236, 72, 153, 0.15)' },
                        { id: 'stock', label: 'Location Stock Registry', icon: Layers, gradient: 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)', shadowColor: 'rgba(59, 130, 246, 0.15)' },
                        { id: 'operations', label: 'Goods Inward Historical logs', icon: FileText, gradient: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)', shadowColor: 'rgba(139, 92, 246, 0.15)' }
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            style={{
                                padding: '0.5rem 1rem', borderRadius: '8px',
                                background: activeTab === tab.id ? tab.gradient : 'white',
                                color: activeTab === tab.id ? 'white' : '#64748B',
                                border: '1px solid #E2E8F0', fontWeight: '800', fontSize: '0.8rem', cursor: 'pointer',
                                display: 'flex', alignItems: 'center', gap: '0.4rem',
                                boxShadow: activeTab === tab.id ? `0 4px 10px ${tab.shadowColor}` : 'none'
                            }}
                        >
                            <tab.icon size={16} /> {tab.label}
                        </button>
                    ))}
                </div>
                {warehouseLimit === 0 && (
                    <div style={{ fontSize: '0.76rem', fontWeight: '700', color: '#92400E', background: '#FEF3C7', border: '1px solid #FDE68A', padding: '0.4rem 0.85rem', borderRadius: '10px' }}>
                        Default: <strong>Main Store</strong> only • Upgrade subscription to unlock <strong>Warehouse</strong>
                    </div>
                )}
            </div>

            {/* Central Auto-Scrolling Frame */}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>

                {/* Tab 1: Godown Profiles */}
                {activeTab === 'profiles' && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem' }}>
                        {warehouses.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((wh) => (
                            <div key={wh.warehouse_id} style={{ background: 'white', borderRadius: '28px', border: '1px solid #E2E8F0', padding: '2rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                                    <span style={{ padding: '0.3rem 0.6rem', borderRadius: '8px', background: '#F0F9F4', color: '#1B6B3A', fontWeight: '800', fontSize: '0.75rem' }}>{wh.warehouse_code}</span>
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                                        <span style={{ display: 'inline-flex', padding: '0.3rem 0.6rem', borderRadius: '8px', background: '#E0F2FE', color: '#0369A1', fontSize: '0.75rem', fontWeight: '800' }}>CAPACITY UTILIZATION: {wh.capacity_utilization}</span>
                                        <span style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: '700' }}>Max: {Number(wh.total_capacity || 10000).toLocaleString()} Units</span>
                                    </div>
                                </div>

                                <h3 style={{ fontSize: '1.2rem', fontWeight: '850', color: '#1E293B', marginBottom: '0.35rem' }}>{wh.warehouse_name}</h3>
                                <div style={{ fontSize: '0.78rem', fontWeight: '700', color: '#047857', marginBottom: '1rem' }}>
                                    Available Stock: {wh.total_items} SKUs • {wh.total_quantity.toLocaleString()} Units
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', borderTop: '1px solid #F1F5F9', paddingTop: '1.25rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.85rem', color: '#475569' }}>
                                        <MapPin size={16} style={{ color: '#64748B', flexShrink: 0 }} />
                                        <span>{wh.address}, {wh.city} - {wh.pincode} ({wh.state})</span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#475569' }}>
                                        <User size={16} style={{ color: '#64748B' }} />
                                        <span>{wh.contact_person}</span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#475569' }}>
                                        <Phone size={16} style={{ color: '#64748B' }} />
                                        <span>{wh.phone_number}</span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#475569' }}>
                                        <Mail size={16} style={{ color: '#64748B' }} />
                                        <span>{wh.email}</span>
                                    </div>
                                </div>

                                {/* Facility Product & Inventory Actions */}
                                <div style={{ borderTop: '1px solid #F1F5F9', marginTop: '1rem', paddingTop: '0.85rem', display: 'flex' }}>
                                    <button 
                                        type="button"
                                        onClick={() => handleOpenViewList(wh)} 
                                        style={{ 
                                            flex: 1,
                                            padding: '0.5rem 0.5rem', borderRadius: '10px', 
                                            background: '#EFF6FF', color: '#1D4ED8', 
                                            border: '1px solid #BFDBFE', fontWeight: '800', fontSize: '0.78rem', cursor: 'pointer', 
                                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' 
                                        }}
                                    >
                                        <Layers size={14} /> View the List
                                    </button>
                                </div>

                                {/* Facility Action Footer */}
                                <div style={{ borderTop: '1px solid #F1F5F9', marginTop: '1.25rem', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <button 
                                        onClick={() => { 
                                            setEditWarehouseForm({ 
                                                ...wh, 
                                                warehouse_name: wh.warehouse_name || '',
                                                warehouse_code: wh.warehouse_code || '',
                                                warehouse_type: wh.warehouse_type || 'godown',
                                                total_capacity: wh.total_capacity || 10000,
                                                address: wh.address || '',
                                                city: wh.city || '',
                                                state: wh.state || '',
                                                pincode: wh.pincode || '',
                                                contact_person: wh.contact_person || '',
                                                phone_number: wh.phone_number || '',
                                                email: wh.email || ''
                                            }); 
                                            setEditingWarehouse(wh.id); 
                                        }} 
                                        style={{ border: '1px solid #E2E8F0', background: 'white', color: '#475569', padding: '0.3rem 0.7rem', borderRadius: '8px', fontSize: '0.75rem', cursor: 'pointer', fontWeight: '700' }}
                                    >
                                        ✏️ Edit
                                    </button>
                                    {!wh.is_main_store && (
                                        confirmingDeleteId === wh.id ? (
                                        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                                            <button
                                                onClick={async (e) => {
                                                    e.stopPropagation();
                                                    if (!(await window.confirm(`Delete godown "${wh.name}"?`))) {
                                                        setConfirmingDeleteId(null);
                                                        return;
                                                    }
                                                    if (activeConfig.passcode) {
                                                        const pin = prompt("Enter Security Passcode to authorize deletion:");
                                                        if (pin !== "1234") {
                                                            alert("Unauthorized: Incorrect security passcode.");
                                                            return;
                                                        }
                                                    }
                                                    deleteWarehouseMutation.mutate(wh.id);
                                                    setConfirmingDeleteId(null);
                                                }}
                                                style={{ border: 'none', background: '#EF4444', color: 'white', padding: '0.3rem 0.6rem', borderRadius: '6px', fontSize: '0.75rem', cursor: 'pointer', fontWeight: '800' }}
                                            >
                                                Delete Godown
                                            </button>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); setConfirmingDeleteId(null); }}
                                                style={{ border: '1px solid #E2E8F0', background: 'white', color: '#64748B', padding: '0.3rem 0.6rem', borderRadius: '6px', fontSize: '0.75rem', cursor: 'pointer', fontWeight: '600' }}
                                            >
                                                No
                                            </button>
                                        </div>
                                    ) : (
                                        <button
                                            onClick={(e) => { e.stopPropagation(); setConfirmingDeleteId(wh.id); }}
                                            style={{ border: 'none', background: '#FEF2F2', color: '#EF4444', padding: '0.4rem', borderRadius: '8px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                                            title="Delete Warehouse Profile"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Tab 2: Location Stock Registry */}
                {activeTab === 'stock' && (
                    <div style={{ background: 'white', borderRadius: '32px', border: '1px solid #E2E8F0', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '1rem 1.25rem 0', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.76rem', fontWeight: '800', color: '#64748B', textTransform: 'uppercase', marginRight: '0.25rem' }}>Location:</span>
                            <button
                                type="button"
                                onClick={() => setLocationFilter('all')}
                                style={{ padding: '0.35rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', background: locationFilter === 'all' ? '#0F172A' : 'white', color: locationFilter === 'all' ? 'white' : '#475569', fontSize: '0.76rem', fontWeight: '750', cursor: 'pointer' }}
                            >
                                All Locations ({whStocks.length})
                            </button>
                            {warehouses.map(w => {
                                const wKey = String(w.warehouse_name || '').toLowerCase();
                                const countForLoc = whStocks.filter(st => {
                                    const stName = String(st.warehouse_name || '').toLowerCase();
                                    if (w.is_main_store) {
                                        return !stName || stName === 'general' || stName === 'unassigned' || stName === 'main store' || stName === 'main godown' || stName === wKey;
                                    }
                                    return stName === wKey || String(st.warehouse_id) === String(w.id);
                                }).length;
                                const isSel = locationFilter === wKey;
                                return (
                                    <button
                                        key={w.id}
                                        type="button"
                                        onClick={() => setLocationFilter(wKey)}
                                        style={{ padding: '0.35rem 0.8rem', borderRadius: '8px', border: '1px solid #CBD5E1', background: isSel ? '#1B6B3A' : 'white', color: isSel ? 'white' : '#475569', fontSize: '0.76rem', fontWeight: '750', cursor: 'pointer' }}
                                    >
                                        {w.warehouse_name} ({countForLoc})
                                    </button>
                                );
                            })}
                        </div>
                        <div style={{ overflowX: 'auto', padding: '1rem' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                                <FilterableTableHead columns={[
                                    { key: 'warehouse_name', label: 'Location', placeholder: 'Name' },
                                    { key: 'product_name', label: 'Product Description', placeholder: 'Product' },
                                    { key: 'zone', label: 'Storage Zone', placeholder: 'Zone A' },
                                    { key: 'current_stock', label: 'Current Stock', placeholder: 'e.g. 100' },
                                    { key: 'damaged', label: 'Damaged Qty', placeholder: 'e.g. 5' },
                                    { key: 'in_transit', label: 'In Transit', placeholder: 'e.g. 10' },
                                    { key: 'valuation', label: 'Sourcing Valuation', placeholder: 'e.g. 50000' }
                                ]} onFilterChange={setColFilters} />
                                <tbody>
                                    {whStocks
                                        .filter(item => {
                                            if (locationFilter === 'all') return true;
                                            const stName = String(item.warehouse_name || '').toLowerCase();
                                            if (locationFilter === 'main store') {
                                                return !stName || stName === 'general' || stName === 'unassigned' || stName === 'main store' || stName === 'main godown';
                                            }
                                            return stName === locationFilter;
                                        })
                                        .filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {}))
                                        .map((st) => (
                                        <tr key={st.wh_stock_id} style={{ borderBottom: '1px solid #F8FAFC', cursor: 'pointer', transition: 'background 0.15s' }} onClick={() => setSelectedStock(st)} onMouseOver={(e) => e.currentTarget.style.background = '#F0FDF4'} onMouseOut={(e) => e.currentTarget.style.background = 'transparent'}>
                                            <td style={{ padding: '1.5rem 2rem', maxWidth: '240px' }}>
                                                <p style={{ fontWeight: '800', color: '#064E3B', fontSize: '0.95rem', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
                                                    {(!st.warehouse_name || st.warehouse_name.toLowerCase() === 'unassigned') ? 'General' : st.warehouse_name}
                                                </p>
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem', maxWidth: '300px' }}>
                                                <p style={{ fontWeight: '700', color: '#1E293B', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>{st.product_name}</p>
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem' }}>
                                                {(() => {
                                                    const coords = [];
                                                    if (st.rack_number && st.rack_number !== 'N/A' && st.rack_number !== 'In Transit') {
                                                        coords.push(`Rack ${st.rack_number.replace(/^Rack\s*/i, '')}`);
                                                    } else if (st.rack_number === 'In Transit') {
                                                        coords.push('In Transit');
                                                    }
                                                    if (st.shelf_number && st.shelf_number !== 'N/A') {
                                                        coords.push(`Shelf ${st.shelf_number.replace(/^Shelf\s*/i, '')}`);
                                                    }
                                                    if (st.bin_number && st.bin_number !== 'N/A') {
                                                        coords.push(`Bin ${st.bin_number.replace(/^Bin\s*/i, '')}`);
                                                    }

                                                    const displayZone = st.zone && st.zone !== 'N/A' ? st.zone : (coords.length > 0 ? 'Zone A' : 'Storage Zone');
                                                    const displayCoords = coords.length > 0 ? coords.join(' | ') : 'Open Floor / General';

                                                    return (
                                                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                                                            <span style={{ fontWeight: '700', color: '#475569' }}>{displayZone}</span>
                                                            <span style={{ fontSize: '0.8rem', color: coords.length > 0 ? '#64748B' : '#94A3B8' }}>
                                                                {displayCoords}
                                                            </span>
                                                        </div>
                                                    );
                                                })()}
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem', fontWeight: '800', color: '#1B6B3A' }}>{st.current_stock} pcs</td>
                                            <td style={{ padding: '1.5rem 2rem' }}>
                                                {(() => {
                                                    const damagedCount =
                                                        st.damaged_qty ??
                                                        st.damaged_stock ??
                                                        st.damagedQuantity ??
                                                        st.damaged ??
                                                        st.broken_stock ??
                                                        0;

                                                    return (
                                                        <span
                                                            style={{
                                                                fontSize: '0.85rem',
                                                                fontWeight: damagedCount > 0 ? '900' : '700',
                                                                color: damagedCount > 0 ? '#EF4444' : '#94A3B8'
                                                            }}
                                                        >
                                                            {damagedCount} pcs
                                                        </span>
                                                    );
                                                })()}
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem' }}>
                                                {st.in_transit_stock > 0 ? (
                                                    <span
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '0.4rem',
                                                            background: '#FEF3C7',
                                                            color: '#B45309',
                                                            padding: '0.35rem 0.75rem',
                                                            borderRadius: '9999px',
                                                            fontSize: '0.85rem',
                                                            fontWeight: '800'
                                                        }}
                                                    >
                                                        <Truck size={14} style={{ color: '#D97706' }} />
                                                        {st.in_transit_stock} pcs
                                                        {st.in_transit_out > 0 && st.in_transit_in === 0 && (
                                                            <span style={{ fontSize: '0.7rem', color: '#92400E', opacity: 0.85 }}>(Out)</span>
                                                        )}
                                                        {st.in_transit_in > 0 && st.in_transit_out === 0 && (
                                                            <span style={{ fontSize: '0.7rem', color: '#92400E', opacity: 0.85 }}>(In)</span>
                                                        )}
                                                    </span>
                                                ) : (
                                                    <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#94A3B8' }}>
                                                        0 pcs
                                                    </span>
                                                )}
                                            </td>
                                            <td style={{ padding: '1.5rem 2rem', fontWeight: '950', color: '#10B981' }}>{formatCurrency(st.warehouse_stock_value)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* Tab 3: Goods Inwards Operations Logs */}
                {activeTab === 'operations' && (
                    <div style={{ background: 'white', borderRadius: '32px', border: '1px solid #E2E8F0', padding: '2.5rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05)' }}>
                        <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B', marginBottom: '1.5rem' }}>Goods Inwards Audit Trail</h3>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                            <thead style={{ background: '#F8FAFC' }}>
                                <tr>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Inward ID</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Purchase bill ref</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Product Description</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Received Qty</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Received By</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Date Received</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Destination Warehouse</th>
                                </tr>
                            </thead>
                            <tbody>
                                {inwards.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((inw) => (
                                    <tr key={inw.inward_id} style={{ borderBottom: '1px solid #F8FAFC' }}>
                                        <td style={{ padding: '1rem', fontWeight: '750' }}>{inw.inward_id}</td>
                                        <td style={{ padding: '1rem', color: '#475569', fontWeight: '700' }}>{inw.purchase_id}</td>
                                        <td style={{ padding: '1rem', fontWeight: '700' }}>{inw.product_name}</td>
                                        <td style={{ padding: '1rem', fontWeight: '800', color: '#1B6B3A' }}>{inw.received_quantity} pcs</td>
                                        <td style={{ padding: '1rem', color: '#475569', fontWeight: '600' }}>{inw.received_by || inw.staff_name || user?.name || user?.username || 'Authorized Staff'}</td>
                                        <td style={{ padding: '1rem', color: '#64748B' }}>{inw.inward_date}</td>
                                        <td style={{ padding: '1rem', color: '#475569', fontWeight: '600' }}>{inw.warehouse_name || inw.destination_warehouse?.name || 'Main Godown'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Tab 4: Inter-Warehouse Transfers */}
                {activeTab === 'transfers' && (
                    <div style={{ background: 'white', borderRadius: '32px', border: '1px solid #E2E8F0', padding: '2.5rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.05)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B' }}>Branch Dispatch & Inter-Transfers</h3>
                            <button onClick={() => setIsTransferModalOpen(true)} style={{ padding: '0.5rem 1rem', borderRadius: '10px', background: '#1B6B3A', color: 'white', border: 'none', fontWeight: '700', cursor: 'pointer' }}>+ Inter-Warehouse Transfer</button>
                        </div>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                            <thead style={{ background: '#F8FAFC' }}>
                                <tr>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Transfer ID</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>From Facility</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>To Facility</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Product Description</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Transfer Qty</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Logistics Carrier / Track ID</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8' }}>Status</th>
                                    <th style={{ padding: '1rem', fontSize: '0.75rem', fontWeight: '800', color: '#94A3B8', textAlign: 'right' }}>Land Shipment</th>
                                </tr>
                            </thead>
                            <tbody>
                                {transfers.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map((trf) => (
                                    <tr key={trf.transfer_id} style={{ borderBottom: '1px solid #F8FAFC' }}>
                                        <td style={{ padding: '1rem', fontWeight: '750' }}>{trf.transfer_id}</td>
                                        <td style={{ padding: '1rem' }}>{trf.source_warehouse}</td>
                                        <td style={{ padding: '1rem' }}>{trf.destination_warehouse}</td>
                                        <td style={{ padding: '1rem', fontWeight: '700' }}>{trf.product_name}</td>
                                        <td style={{ padding: '1rem', fontWeight: '800', color: '#1B6B3A' }}>{trf.transfer_quantity} pcs</td>
                                        <td style={{ padding: '1rem', color: '#64748B' }}>{trf.carrier_name} ({trf.tracking_number})</td>
                                        <td style={{ padding: '1rem' }}>
                                            <span style={{
                                                display: 'inline-flex', padding: '0.25rem 0.5rem', borderRadius: '6px',
                                                background: trf.transfer_status === 'Completed' ? '#ECFDF5' : '#FFFBEB',
                                                color: trf.transfer_status === 'Completed' ? '#10B981' : '#B45309',
                                                fontSize: '0.75rem', fontWeight: '800'
                                            }}>{trf.transfer_status.toUpperCase()}</span>
                                        </td>
                                        <td style={{ padding: '1rem', textAlign: 'right' }}>
                                            {trf.transfer_status !== 'Completed' && (
                                                <button
                                                    onClick={() => setReceivingTransferId(trf.transfer_id)}
                                                    style={{ padding: '0.4rem 0.8rem', borderRadius: '8px', border: 'none', background: '#1B6B3A', color: 'white', fontWeight: '700', fontSize: '0.8rem', cursor: 'pointer' }}
                                                >Mark Received</button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
            
            {/* Receive Transfer Modal */}
            {receivingTransferId && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '420px', borderRadius: '28px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B' }}>Receive Stock</h3>
                            <button onClick={() => { setReceivingTransferId(null); setReceiveForm({ rack_number: '', shelf_number: '', bin_number: '', zone: '' }); }} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}>X</button>
                        </div>
                        <p style={{ color: '#475569', marginBottom: '1.5rem', fontSize: '0.95rem' }}>Where are you storing this received stock in the destination warehouse?</p>
                        
                        <form onSubmit={handleCompleteTransfer} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Destination Zone</label>
                                    <input type='text' value={receiveForm.zone} onChange={(e) => setReceiveForm({ ...receiveForm, zone: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '600' }} placeholder='e.g. Zone A' />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Destination Rack</label>
                                    <input type='text' value={receiveForm.rack_number} onChange={(e) => setReceiveForm({ ...receiveForm, rack_number: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '600' }} placeholder='e.g. Rack A1' />
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Destination Shelf</label>
                                    <input type='text' value={receiveForm.shelf_number} onChange={(e) => setReceiveForm({ ...receiveForm, shelf_number: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '600' }} placeholder='e.g. Shelf 3' />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Destination Bin</label>
                                    <input type='text' value={receiveForm.bin_number} onChange={(e) => setReceiveForm({ ...receiveForm, bin_number: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '600' }} placeholder='e.g. Bin B2' />
                                </div>
                            </div>

                            <button type='submit' disabled={receiveTransferMutation.isLoading} style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: 'linear-gradient(135deg, #059669 0%, #047857 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1.1rem', cursor: 'pointer', boxShadow: '0 10px 20px rgba(5, 150, 105, 0.25)', opacity: receiveTransferMutation.isLoading ? 0.7 : 1 }}>
                                {receiveTransferMutation.isLoading ? 'Receiving...' : 'Confirm Receipt'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Goods Inward Receiving Modal */}
            {isInwardModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '440px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B' }}>Goods Inward Receipt</h3>
                            <button onClick={() => { resetInwardForm(); setIsInwardModalOpen(false); }} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <form onSubmit={handleLogInward} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Purchase Bill / Ref ID</label>
                                <input required type="text" value={newInward.purchase_id} onChange={(e) => setNewInward({ ...newInward, purchase_id: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '600' }} placeholder="BILL-90112" />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Product Name</label>
                                <select value={newInward.stock_id} onChange={(e) => setNewInward({ ...newInward, stock_id: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '600' }}>
                                    {inwardProductsList.map(s => <option key={s.id} value={s.id}>{s.name} ({s.sku}) — Current Stock: {s.quantity} pcs</option>)}
                                </select>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Received Quantity</label>
                                <input required type="number" min="1" value={newInward.received_quantity} onChange={(e) => setNewInward({ ...newInward, received_quantity: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '600' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Received By / Staff</label>
                                <input
                                    type="text"
                                    value={newInward.received_by || newInward.staff_name || ''}
                                    onChange={(e) => setNewInward({ ...newInward, received_by: e.target.value, staff_name: e.target.value })}
                                    style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '600' }}
                                    placeholder={user?.name || user?.username || "Staff Member Name"}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Receiving Destination Warehouse</label>
                                <select 
                                    value={newInward.destination_warehouse_id || newInward.warehouse_id} 
                                    onChange={(e) => {
                                        const selWh = warehouses.find(w => String(w.id) === String(e.target.value));
                                        setNewInward({ 
                                            ...newInward, 
                                            warehouse_id: e.target.value,
                                            destination_warehouse_id: e.target.value,
                                            warehouse_name: selWh?.warehouse_name || 'Main Godown'
                                        });
                                    }} 
                                    style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '600' }}
                                >
                                    {warehouses.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map(w => <option key={w.id} value={w.id}>{w.warehouse_name}</option>)}
                                </select>
                            </div>

                            <button type="submit" style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1.1rem', cursor: 'pointer', boxShadow: '0 10px 20px rgba(124, 58, 237, 0.25)' }}>
                                Log Good Inward Receipt
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Stock Transfer Modal (Warehouse <-> Main Showroom) */}
            {isTransferModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '460px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B' }}>Warehouse ⇄ Showroom Transfer</h3>
                            <button onClick={() => setIsTransferModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <form onSubmit={handleSaveTransfer} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Select Product</label>
                                <select 
                                    required
                                    value={newTransfer.stock_id} 
                                    onChange={(e) => {
                                        const selectedId = e.target.value;
                                        const transferableItems = [...(dbProducts || []).filter(p => p.product_type !== 'service'), ...(dbStocks || [])];
                                        const selItem = transferableItems.find(s => String(s.id) === String(selectedId));
                                        const locStr = String(selItem?.warehouse_id || selItem?.warehouse || selItem?.location || '').toLowerCase();
                                        const isMain = !locStr || ['main store', 'main showroom', 'main godown', 'main-store', 'general'].includes(locStr);
                                        const mainWh = warehouses.find(w => w.is_main_store || w.code === 'MAIN-STORE');
                                        const secWh = warehouses.find(w => !w.is_main_store && w.code !== 'MAIN-STORE');
                                        const srcId = isMain ? String(mainWh?.id || 'main-store') : String(secWh?.id || newTransfer.source_warehouse_id);
                                        const dstId = isMain ? String(secWh?.id || '') : String(mainWh?.id || 'main-store');
                                        setNewTransfer({ ...newTransfer, stock_id: selectedId, source_warehouse_id: srcId, destination_warehouse_id: dstId });
                                    }} 
                                    style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '600' }}
                                >
                                    <option value="">-- Select Product --</option>
                                    {(dbProducts || []).filter(p => p.product_type !== 'service' && (parseFloat(p.quantity) || 0) > 0).map(p => {
                                        const locLabel = (!p.warehouse_id || ['main store', 'main showroom', 'main godown', 'main-store', 'general'].includes(String(p.warehouse_id).toLowerCase())) ? 'Main Showroom' : (p.warehouse_id || 'Warehouse');
                                        return (
                                            <option key={`bp-${p.id}`} value={p.id}>
                                                {p.name} — {locLabel} (Avail: {p.quantity} {p.unit || 'pcs'})
                                            </option>
                                        );
                                    })}
                                    {(dbStocks || []).filter(s => (parseFloat(s.quantity) || 0) > 0).map(s => (
                                        <option key={`st-${s.id}`} value={s.id}>
                                            {s.name} — {s.location || 'Main Showroom'} (Avail: {s.quantity} pcs)
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>From Location</label>
                                    <select value={newTransfer.source_warehouse_id} onChange={(e) => setNewTransfer({ ...newTransfer, source_warehouse_id: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '600' }}>
                                        {warehouses.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map(w => (
                                            <option key={w.id} value={w.id}>{w.is_main_store ? 'Main Showroom' : w.warehouse_name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>To Location</label>
                                    <select value={newTransfer.destination_warehouse_id} onChange={(e) => setNewTransfer({ ...newTransfer, destination_warehouse_id: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '600' }}>
                                        {warehouses.filter(item => applyTableFilters(item, typeof colFilters !== "undefined" ? colFilters : {})).map(w => (
                                            <option key={w.id} value={w.id}>{w.is_main_store ? 'Main Showroom' : w.warehouse_name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Quantity to Transfer</label>
                                <input required type="number" min="1" step="any" value={newTransfer.transfer_quantity} onChange={(e) => setNewTransfer({ ...newTransfer, transfer_quantity: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '600' }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Logistics Carrier / Reference</label>
                                <input required type="text" value={newTransfer.carrier_name} onChange={(e) => setNewTransfer({ ...newTransfer, carrier_name: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', fontWeight: '600' }} placeholder="e.g. Internal Van / Bluedart" />
                            </div>

                            <button type="submit" style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1.05rem', cursor: 'pointer', boxShadow: '0 10px 20px rgba(124, 58, 237, 0.25)' }}>
                                Transfer Stock
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Live Stock Movement History Drawer & Ledger Dynamics */}
            {selectedStock && (
                <StockMovementHistory
                    selectedStock={{
                        ...selectedStock,
                        ...(whStocks.find(s => s.id === selectedStock.id) || {})
                    }}
                    onClose={() => setSelectedStock(null)}
                    rawStockHistory={rawStockHistory}
                    reportsData={reportsData}
                    formatCurrency={formatCurrency}
                />
            )}

            {/* Edit Warehouse Modal */}
            {editingWarehouse && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6,78,59,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '560px', borderRadius: '28px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', maxHeight: '90vh', overflowY: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '900', color: '#064E3B', margin: 0 }}>✏️ Edit Warehouse Profile</h3>
                            <button onClick={() => setEditingWarehouse(null)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>
                        <form onSubmit={handleEditWarehouseSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Warehouse Name <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input 
                                        required 
                                        type="text" 
                                        maxLength={50}
                                        value={editWarehouseForm.warehouse_name || editWarehouseForm.name || ''} 
                                        onChange={(e) => setEditWarehouseForm(prev => ({ ...prev, warehouse_name: e.target.value.slice(0, 50), name: e.target.value.slice(0, 50) }))} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                        placeholder="Delhi Godown" 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Warehouse Code <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input 
                                        required 
                                        type="text" 
                                        maxLength={20}
                                        value={editWarehouseForm.warehouse_code || editWarehouseForm.code || ''} 
                                        onChange={(e) => setEditWarehouseForm(prev => ({ ...prev, warehouse_code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 20), code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 20) }))} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                        placeholder="WH-DEL-04" 
                                    />
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Facility Type</label>
                                    <select 
                                        value={editWarehouseForm.warehouse_type || editWarehouseForm.type || 'godown'} 
                                        onChange={(e) => setEditWarehouseForm(prev => ({ ...prev, warehouse_type: e.target.value, type: e.target.value }))} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }}
                                    >
                                        <option value="godown">Godown (Bulk Storage)</option>
                                        <option value="store">Store Outlet (Retail)</option>
                                        <option value="DC">Distribution Center (logistics)</option>
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Total Storage Capacity (Units) <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input 
                                        required 
                                        type="text" 
                                        value={editWarehouseForm.total_capacity || ''} 
                                        onChange={(e) => setEditWarehouseForm(prev => ({ ...prev, total_capacity: e.target.value.replace(/\D/g, '').slice(0, 9) }))} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                        placeholder="10000" 
                                    />
                                </div>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Address <span style={{ color: '#EF4444' }}>*</span></label>
                                <input 
                                    required 
                                    type="text" 
                                    maxLength={150}
                                    value={editWarehouseForm.address || ''} 
                                    onChange={(e) => setEditWarehouseForm(prev => ({ ...prev, address: e.target.value.slice(0, 150) }))} 
                                    style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                    placeholder="Plot No 40..." 
                                />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Pincode (6 Digits) <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input
                                        required
                                        type="text"
                                        value={editWarehouseForm.pincode || ''}
                                        onChange={(e) => {
                                            const pin = e.target.value.replace(/\D/g, '').slice(0, 6);
                                            let autoCity = editWarehouseForm.city || '';
                                            let autoState = editWarehouseForm.state || '';
                                            if (pin === '602001' || pin === '602002') { autoCity = 'Tiruvallur'; autoState = 'Tamil Nadu'; }
                                            else if (pin.startsWith('600')) { autoCity = 'Chennai'; autoState = 'Tamil Nadu'; }
                                            else if (pin.startsWith('110')) { autoCity = 'Delhi'; autoState = 'Delhi'; }
                                            else if (pin.startsWith('560')) { autoCity = 'Bengaluru'; autoState = 'Karnataka'; }
                                            else if (pin.startsWith('400')) { autoCity = 'Mumbai'; autoState = 'Maharashtra'; }
                                            setEditWarehouseForm(prev => ({ ...prev, pincode: pin, city: autoCity, state: autoState }));
                                        }}
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }}
                                        placeholder="e.g. 602001"
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>City <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input 
                                        required 
                                        type="text" 
                                        value={editWarehouseForm.city || ''} 
                                        onChange={(e) => setEditWarehouseForm(prev => ({ ...prev, city: e.target.value.replace(/[^a-zA-Z\s-]/g, '').slice(0, 50) }))} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                        placeholder="Tiruvallur / Chennai" 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>State <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input 
                                        required 
                                        type="text" 
                                        value={editWarehouseForm.state || ''} 
                                        onChange={(e) => setEditWarehouseForm(prev => ({ ...prev, state: e.target.value.replace(/[^a-zA-Z\s-]/g, '').slice(0, 50) }))} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                        placeholder="Tamil Nadu" 
                                    />
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Contact Person <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input 
                                        required 
                                        type="text" 
                                        value={editWarehouseForm.contact_person || ''} 
                                        onChange={(e) => setEditWarehouseForm(prev => ({ ...prev, contact_person: e.target.value.replace(/[^a-zA-Z\s.-]/g, '').slice(0, 50) }))} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                        placeholder="Ashwin" 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Mobile (10 Digits) <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input
                                        required
                                        type="tel"
                                        value={editWarehouseForm.phone_number || ''}
                                        onChange={(e) => setEditWarehouseForm(prev => ({ ...prev, phone_number: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }}
                                        placeholder="9876543210"
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Contact Email</label>
                                    <input
                                        type="email"
                                        value={editWarehouseForm.email || ''}
                                        onChange={(e) => setEditWarehouseForm(prev => ({ ...prev, email: e.target.value.trim().slice(0, 80) }))}
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }}
                                        placeholder="manager@domain.com"
                                    />
                                </div>
                            </div>
                            <button type="submit" disabled={updateWarehouseMutation.isPending} style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', background: 'linear-gradient(135deg, #10B981, #047857)', color: 'white', border: 'none', fontWeight: '800', cursor: 'pointer', marginTop: '0.5rem' }}>
                                {updateWarehouseMutation.isPending ? 'Saving Changes...' : 'Save Changes'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Create Warehouse Profile Modal */}
            {isCreateModalOpen && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(6, 78, 59, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(8px)', padding: '2rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '560px', borderRadius: '32px', padding: '2.5rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', maxHeight: '90vh', overflowY: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '850', color: '#064E3B', margin: 0 }}>Register New Warehouse Facility</h3>
                            <button onClick={() => setIsCreateModalOpen(false)} style={{ border: 'none', background: '#F1F5F9', padding: '0.6rem', borderRadius: '14px', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <form onSubmit={handleCreateWarehouse} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Warehouse Name <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input 
                                        required 
                                        type="text" 
                                        maxLength={50}
                                        value={newWarehouse.warehouse_name} 
                                        onChange={(e) => setNewWarehouse({ ...newWarehouse, warehouse_name: e.target.value.slice(0, 50) })} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                        placeholder="Delhi Godown" 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Warehouse Code <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input 
                                        required 
                                        type="text" 
                                        maxLength={20}
                                        value={newWarehouse.warehouse_code} 
                                        onChange={(e) => setNewWarehouse({ ...newWarehouse, warehouse_code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 20) })} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                        placeholder="WH-DEL-04" 
                                    />
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Facility Type</label>
                                    <select value={newWarehouse.warehouse_type} onChange={(e) => setNewWarehouse({ ...newWarehouse, warehouse_type: e.target.value })} style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white' }}>
                                        <option value="godown">Godown (Bulk Storage)</option>
                                        <option value="store">Store Outlet (Retail)</option>
                                        <option value="DC">Distribution Center (logistics)</option>
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Total Storage Capacity (Units) <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input 
                                        required 
                                        type="text" 
                                        value={newWarehouse.total_capacity || ''} 
                                        onChange={(e) => setNewWarehouse({ ...newWarehouse, total_capacity: e.target.value.replace(/\D/g, '').slice(0, 9) })} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                        placeholder="10000" 
                                    />
                                </div>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Address <span style={{ color: '#EF4444' }}>*</span></label>
                                <input 
                                    required 
                                    type="text" 
                                    maxLength={150}
                                    value={newWarehouse.address} 
                                    onChange={(e) => setNewWarehouse({ ...newWarehouse, address: e.target.value.slice(0, 150) })} 
                                    style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                    placeholder="Plot No 40..." 
                                />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Pincode (6 Digits) <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input
                                        required
                                        type="text"
                                        value={newWarehouse.pincode}
                                        onChange={(e) => {
                                            const pin = e.target.value.replace(/\D/g, '').slice(0, 6);
                                            let autoCity = newWarehouse.city;
                                            let autoState = newWarehouse.state;
                                            if (pin === '602001' || pin === '602002') { autoCity = 'Tiruvallur'; autoState = 'Tamil Nadu'; }
                                            else if (pin.startsWith('600')) { autoCity = 'Chennai'; autoState = 'Tamil Nadu'; }
                                            else if (pin.startsWith('110')) { autoCity = 'Delhi'; autoState = 'Delhi'; }
                                            else if (pin.startsWith('560')) { autoCity = 'Bengaluru'; autoState = 'Karnataka'; }
                                            else if (pin.startsWith('400')) { autoCity = 'Mumbai'; autoState = 'Maharashtra'; }
                                            setNewWarehouse({ ...newWarehouse, pincode: pin, city: autoCity, state: autoState });
                                        }}
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }}
                                        placeholder="e.g. 602001"
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>City <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input 
                                        required 
                                        type="text" 
                                        value={newWarehouse.city} 
                                        onChange={(e) => setNewWarehouse({ ...newWarehouse, city: e.target.value.replace(/[^a-zA-Z\s-]/g, '').slice(0, 50) })} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                        placeholder="Tiruvallur / Chennai" 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>State <span style={{ color: '#EF4444' }}>*</span></label>
                                    <select
                                        required
                                        value={newWarehouse.state}
                                        onChange={(e) => setNewWarehouse({ ...newWarehouse, state: e.target.value })}
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none', background: 'white', fontWeight: '600' }}
                                    >
                                        <option value="">-- Select State --</option>
                                        {INDIAN_STATES.map(st => <option key={st} value={st}>{st}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Contact Person <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input 
                                        required 
                                        type="text" 
                                        value={newWarehouse.contact_person} 
                                        onChange={(e) => setNewWarehouse({ ...newWarehouse, contact_person: e.target.value.replace(/[^a-zA-Z\s.-]/g, '').slice(0, 50) })} 
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }} 
                                        placeholder="Ashwin" 
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>Mobile (10 Digits) <span style={{ color: '#EF4444' }}>*</span></label>
                                    <input
                                        required
                                        type="tel"
                                        value={newWarehouse.phone_number}
                                        onChange={(e) => setNewWarehouse({ ...newWarehouse, phone_number: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                                        style={{ width: '100%', padding: '0.8rem', borderRadius: '12px', border: '1px solid #E2E8F0', outline: 'none' }}
                                        placeholder="9876543210"
                                    />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem' }}>
                                        Contact Email Address
                                    </label>
                                    <input
                                        type="email"
                                        autoComplete="off"
                                        pattern="^[a-zA-Z0-9._%+-]+@bnxmail\.com$"
                                        value={newWarehouse.email}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setNewWarehouse({ ...newWarehouse, email: val });
                                            if (val && !BNX_EMAIL_REGEX.test(val.trim())) {
                                                setWarehouseEmailError("Only @bnxmail.com addresses are allowed (e.g., name@bnxmail.com)");
                                            } else {
                                                setWarehouseEmailError('');
                                            }
                                        }}
                                        onBlur={(e) => {
                                            const val = (e.target.value || '').trim();
                                            if (val && !BNX_EMAIL_REGEX.test(val)) {
                                                setWarehouseEmailError("Only @bnxmail.com addresses are allowed (e.g., name@bnxmail.com)");
                                            }
                                        }}
                                        style={{ 
                                            width: '100%', 
                                            padding: '0.8rem', 
                                            borderRadius: '12px', 
                                            border: warehouseEmailError ? '2px solid #EF4444' : '1px solid #E2E8F0', 
                                            outline: 'none',
                                            background: warehouseEmailError ? '#FEF2F2' : 'white'
                                        }}
                                        placeholder="e.g. name@bnxmail.com"
                                    />
                                    {warehouseEmailError && (
                                        <p style={{ margin: '0.35rem 0 0 0', color: '#EF4444', fontSize: '0.72rem', fontWeight: '700' }}>
                                            {warehouseEmailError}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <button type="submit" disabled={createWarehouseMutation.isPending} style={{ width: '100%', padding: '1rem', borderRadius: '16px', background: 'linear-gradient(135deg, #7C3AED 0%, #6D28D9 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1.1rem', cursor: 'pointer', boxShadow: '0 10px 20px rgba(124, 58, 237, 0.25)' }}>
                                {createWarehouseMutation.isPending ? 'Registering Facility...' : 'Register Facility Profile'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Add New Product to Specific Warehouse Modal */}
            {isAddProductModalOpen && targetWarehouseForProduct && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, backdropFilter: 'blur(4px)', padding: '1.5rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '650px', borderRadius: '28px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
                        <div style={{ padding: '1.5rem 2rem', background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)', color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '850' }}>Add New Product</h3>
                                <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', opacity: 0.9 }}>Assign & Stock Item for Warehouse: <strong>{targetWarehouseForProduct.warehouse_name}</strong> ({targetWarehouseForProduct.warehouse_code})</p>
                            </div>
                            <button onClick={() => setIsAddProductModalOpen(false)} style={{ border: 'none', background: 'rgba(255,255,255,0.2)', color: 'white', padding: '0.4rem', borderRadius: '8px', cursor: 'pointer' }}>
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleCreateWarehouseProductSubmit} style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.25rem', maxHeight: '78vh', overflowY: 'auto' }}>
                            {/* Warehouse Banner */}
                            <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '12px', padding: '0.75rem 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#047857', fontWeight: '700' }}>
                                <WarehouseIcon size={18} />
                                <span>Target Facility: {targetWarehouseForProduct.warehouse_name} ({targetWarehouseForProduct.warehouse_code})</span>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Product Name *</label>
                                    <input required type="text" value={newWarehouseProduct.name} onChange={(e) => setNewWarehouseProduct({ ...newWarehouseProduct, name: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.9rem' }} placeholder="e.g. Industrial Steel Pipe 2 inch" />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem', textTransform: 'uppercase' }}>SKU Code *</label>
                                    <input required type="text" value={newWarehouseProduct.sku} onChange={(e) => setNewWarehouseProduct({ ...newWarehouseProduct, sku: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.9rem' }} placeholder="e.g. WH-SKU-01" />
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Category</label>
                                    <input type="text" value={newWarehouseProduct.category} onChange={(e) => setNewWarehouseProduct({ ...newWarehouseProduct, category: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.9rem' }} placeholder="General" />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Primary Unit</label>
                                    <select value={newWarehouseProduct.unit} onChange={(e) => setNewWarehouseProduct({ ...newWarehouseProduct, unit: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.9rem', background: 'white' }}>
                                        <option value="PCS">PCS</option>
                                        <option value="Box">Box</option>
                                        <option value="Kg">Kg</option>
                                        <option value="Mtr">Mtr</option>
                                        <option value="Nos">Nos</option>
                                        <option value="Ltr">Ltr</option>
                                        <option value="Set">Set</option>
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Opening Stock *</label>
                                    <input required type="number" min="0" value={newWarehouseProduct.quantity} onChange={(e) => setNewWarehouseProduct({ ...newWarehouseProduct, quantity: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.9rem', fontWeight: '800', color: '#047857' }} placeholder="10" />
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Purchase Price / Unit Cost (₹)</label>
                                    <input type="number" min="0" step="any" value={newWarehouseProduct.purchase_price} onChange={(e) => setNewWarehouseProduct({ ...newWarehouseProduct, purchase_price: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.9rem' }} placeholder="0" />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Selling Price / MRP (₹)</label>
                                    <input type="number" min="0" step="any" value={newWarehouseProduct.selling_price} onChange={(e) => setNewWarehouseProduct({ ...newWarehouseProduct, selling_price: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.9rem' }} placeholder="0" />
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Barcode</label>
                                    <input type="text" value={newWarehouseProduct.barcode} onChange={(e) => setNewWarehouseProduct({ ...newWarehouseProduct, barcode: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.9rem' }} placeholder="Scan / Optional" />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#64748B', marginBottom: '0.4rem', textTransform: 'uppercase' }}>HSN Code</label>
                                    <input type="text" value={newWarehouseProduct.hsn_code} onChange={(e) => setNewWarehouseProduct({ ...newWarehouseProduct, hsn_code: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.9rem' }} placeholder="e.g. 7306" />
                                </div>
                            </div>

                            {/* Storage Location & Coordinates */}
                            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '16px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#0F172A', fontWeight: '800', fontSize: '0.82rem' }}>
                                    <span>📍</span>
                                    <span>Storage Zone & Physical Coordinates</span>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Storage Zone</label>
                                        <input type="text" value={newWarehouseProduct.zone} onChange={(e) => setNewWarehouseProduct({ ...newWarehouseProduct, zone: e.target.value })} style={{ width: '100%', padding: '0.7rem', borderRadius: '10px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.85rem', background: 'white' }} placeholder="Zone A" />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Rack No.</label>
                                        <input type="text" value={newWarehouseProduct.rack_number} onChange={(e) => setNewWarehouseProduct({ ...newWarehouseProduct, rack_number: e.target.value })} style={{ width: '100%', padding: '0.7rem', borderRadius: '10px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.85rem', background: 'white' }} placeholder="Rack 4" />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Shelf No.</label>
                                        <input type="text" value={newWarehouseProduct.shelf_number} onChange={(e) => setNewWarehouseProduct({ ...newWarehouseProduct, shelf_number: e.target.value })} style={{ width: '100%', padding: '0.7rem', borderRadius: '10px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.85rem', background: 'white' }} placeholder="Shelf 2" />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: '800', color: '#64748B', marginBottom: '0.35rem', textTransform: 'uppercase' }}>Bin No.</label>
                                        <input type="text" value={newWarehouseProduct.bin_number} onChange={(e) => setNewWarehouseProduct({ ...newWarehouseProduct, bin_number: e.target.value })} style={{ width: '100%', padding: '0.7rem', borderRadius: '10px', border: '1px solid #CBD5E1', outline: 'none', fontSize: '0.85rem', background: 'white' }} placeholder="Bin B1" />
                                    </div>
                                </div>
                            </div>

                            <button type="submit" style={{ width: '100%', padding: '0.9rem', borderRadius: '14px', background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)', color: 'white', border: 'none', fontWeight: '800', fontSize: '1rem', cursor: 'pointer', boxShadow: '0 8px 16px rgba(16, 185, 129, 0.25)', marginTop: '0.5rem' }}>
                                Save Product to {targetWarehouseForProduct.warehouse_name}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* View Assigned Products List Modal for Specific Warehouse */}
            {isViewListModalOpen && targetWarehouseForList && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200, backdropFilter: 'blur(4px)', padding: '1.5rem' }}>
                    <div style={{ background: 'white', width: '100%', maxWidth: '850px', borderRadius: '28px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', border: '1px solid #E2E8F0', overflow: 'hidden', maxHeight: '88vh', display: 'flex', flexDirection: 'column' }}>
                        {/* Header */}
                        <div style={{ padding: '1.5rem 2rem', background: 'linear-gradient(135deg, #1E40AF 0%, #1D4ED8 100%)', color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <WarehouseIcon size={24} />
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '850' }}>{targetWarehouseForList.warehouse_name} — Products List</h3>
                                    <p style={{ margin: '0.1rem 0 0', fontSize: '0.8rem', opacity: 0.9 }}>Facility Code: <strong>{targetWarehouseForList.warehouse_code}</strong> | Total Items: <strong>{warehouseAssignedProducts.length}</strong></p>
                                </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <button onClick={() => setIsViewListModalOpen(false)} style={{ border: 'none', background: 'rgba(255,255,255,0.2)', color: 'white', padding: '0.4rem', borderRadius: '8px', cursor: 'pointer' }}>
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        {/* Filter Search Bar */}
                        <div style={{ padding: '1rem 1.5rem', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ position: 'relative', width: '280px' }}>
                                <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                                <input
                                    type="text"
                                    value={viewListSearch}
                                    onChange={(e) => setViewListSearch(e.target.value)}
                                    placeholder="Search product, SKU..."
                                    style={{ width: '100%', padding: '0.45rem 0.75rem 0.45rem 2.2rem', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.85rem', outline: 'none', background: 'white' }}
                                />
                            </div>
                            <div style={{ fontSize: '0.8rem', fontWeight: '700', color: '#64748B' }}>
                                Total Inventory Value: <strong style={{ color: '#047857' }}>{formatCurrency(warehouseAssignedProducts.reduce((acc, p) => acc + (p.quantity * (p.purchase_price || 0)), 0))}</strong>
                            </div>
                        </div>

                        {/* Products Table */}
                        <div style={{ overflowY: 'auto', flex: 1, padding: '1rem 1.5rem' }}>
                            {warehouseAssignedProducts.filter(p => !viewListSearch || p.name.toLowerCase().includes(viewListSearch.toLowerCase()) || p.sku.toLowerCase().includes(viewListSearch.toLowerCase())).length > 0 ? (
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
                                    <thead>
                                        <tr style={{ background: '#F1F5F9', borderBottom: '1px solid #E2E8F0' }}>
                                            <th style={{ padding: '0.75rem 1rem', fontWeight: '800', color: '#475569' }}>Product Name</th>
                                            <th style={{ padding: '0.75rem 1rem', fontWeight: '800', color: '#475569' }}>SKU Code</th>
                                            <th style={{ padding: '0.75rem 1rem', fontWeight: '800', color: '#475569' }}>Category</th>
                                            <th style={{ padding: '0.75rem 1rem', fontWeight: '800', color: '#475569', textAlign: 'right' }}>Stock / Qty</th>
                                            <th style={{ padding: '0.75rem 1rem', fontWeight: '800', color: '#475569' }}>Unit</th>
                                            <th style={{ padding: '0.75rem 1rem', fontWeight: '800', color: '#475569', textAlign: 'right' }}>Unit Cost</th>
                                            <th style={{ padding: '0.75rem 1rem', fontWeight: '800', color: '#475569', textAlign: 'center' }}>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {warehouseAssignedProducts
                                            .filter(p => !viewListSearch || p.name.toLowerCase().includes(viewListSearch.toLowerCase()) || p.sku.toLowerCase().includes(viewListSearch.toLowerCase()))
                                            .map((prod, idx) => (
                                                <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                    <td style={{ padding: '0.75rem 1rem', fontWeight: '800', color: '#1E293B' }}>{prod.name}</td>
                                                    <td style={{ padding: '0.75rem 1rem', fontWeight: '700', color: '#3B82F6' }}>{prod.sku}</td>
                                                    <td style={{ padding: '0.75rem 1rem', color: '#64748B', fontWeight: '600' }}>{prod.category}</td>
                                                    <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: '800', color: prod.quantity > 5 ? '#047857' : '#DC2626' }}>{prod.quantity}</td>
                                                    <td style={{ padding: '0.75rem 1rem', color: '#475569', fontWeight: '700' }}>{prod.unit}</td>
                                                    <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: '700', color: '#1E293B' }}>{formatCurrency(prod.purchase_price)}</td>
                                                    <td style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>
                                                        <span style={{ fontSize: '0.72rem', fontWeight: '800', padding: '0.2rem 0.5rem', borderRadius: '6px', background: prod.quantity > 5 ? '#F0FDF4' : '#FEF2F2', color: prod.quantity > 5 ? '#15803D' : '#DC2626' }}>
                                                            {prod.quantity > 5 ? 'In Stock' : (prod.quantity > 0 ? 'Low Stock' : 'Out of Stock')}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                    </tbody>
                                </table>
                            ) : (
                                <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#94A3B8' }}>
                                    <Folder size={40} style={{ margin: '0 auto 0.75rem', opacity: 0.5, display: 'block' }} />
                                    <p style={{ margin: 0, fontWeight: '700', fontSize: '0.95rem' }}>No products found for this warehouse facility.</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BusinessWarehouse;
