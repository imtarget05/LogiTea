CREATE OR REPLACE FUNCTION public.adjust_inventory_stock(
  p_organization_id uuid,
  p_warehouse_id uuid,
  p_product_id uuid,
  p_user_id uuid,
  p_expected_quantity numeric,
  p_new_quantity numeric,
  p_reason text
)
RETURNS SETOF public.stock_movements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  current_quantity numeric;
  reserved_quantity numeric;
  cost numeric;
  difference numeric;
BEGIN
  IF p_new_quantity IS NULL
     OR p_new_quantity < 0
     OR p_new_quantity::text IN ('NaN', 'Infinity', '-Infinity') THEN
    RAISE EXCEPTION 'new_quantity must be finite and non-negative'
      USING ERRCODE = '22023';
  END IF;

  SELECT quantity_on_hand, quantity_reserved, cost_price
    INTO current_quantity, reserved_quantity, cost
    FROM public.products
   WHERE id = p_product_id
     AND organization_id = p_organization_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'product not found in organization' USING ERRCODE = 'P0002';
  END IF;

  PERFORM 1
    FROM public.warehouses
   WHERE id = p_warehouse_id
     AND organization_id = p_organization_id
   FOR KEY SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'warehouse not found in organization' USING ERRCODE = 'P0002';
  END IF;

  PERFORM 1
    FROM public.users
   WHERE id = p_user_id
     AND organization_id = p_organization_id
     AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'user not found in organization' USING ERRCODE = 'P0002';
  END IF;

  IF current_quantity IS DISTINCT FROM p_expected_quantity THEN
    RAISE EXCEPTION 'stock changed concurrently' USING ERRCODE = '40001';
  END IF;

  difference := p_new_quantity - current_quantity;
  IF difference = 0 THEN
    RETURN;
  END IF;

  UPDATE public.products
     SET quantity_on_hand = p_new_quantity,
         quantity_available = p_new_quantity - COALESCE(reserved_quantity, 0)
   WHERE id = p_product_id
     AND organization_id = p_organization_id;

  RETURN QUERY
  INSERT INTO public.stock_movements (
    id, organization_id, warehouse_id, product_id, movement_type,
    quantity, cost_per_unit, total_cost, quantity_before, quantity_after,
    notes, created_by
  )
  VALUES (
    gen_random_uuid(), p_organization_id, p_warehouse_id, p_product_id, 'ADJUSTMENT',
    abs(difference), cost, cost * abs(difference), current_quantity, p_new_quantity,
    COALESCE(p_reason, 'Stock adjustment'), p_user_id
  )
  RETURNING *;
END;
$$;

REVOKE ALL ON FUNCTION public.adjust_inventory_stock(
  uuid, uuid, uuid, uuid, numeric, numeric, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_inventory_stock(
  uuid, uuid, uuid, uuid, numeric, numeric, text
) TO service_role;
