-- Descuento de saldo de gift cards: una sola funcion, atomica e idempotente. Importes en centimos.
create or replace function public.redeem_gift_card_balance(
  p_gift_card_id uuid, p_amount integer, p_user_id uuid, p_reference_id text, p_reference_type text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_card gift_cards%rowtype;
  v_new integer;
begin
  if p_amount is null or p_amount <= 0 or p_reference_id is null then
    return jsonb_build_object('success', false, 'error', 'invalid_request');
  end if;

  select * into v_card from gift_cards where id = p_gift_card_id for update;
  if not found then
    return jsonb_build_object('success', false, 'error', 'gift_card_not_found');
  end if;

  -- Reintento del mismo cobro: ya se desconto.
  if exists (select 1 from gift_card_transactions where gift_card_id = p_gift_card_id and reference_id = p_reference_id) then
    return jsonb_build_object('success', true, 'already_processed', true, 'new_balance', v_card.amount);
  end if;

  if v_card.status <> 'active' then
    return jsonb_build_object('success', false, 'error', 'status_' || v_card.status);
  end if;
  if v_card.amount < p_amount then
    return jsonb_build_object('success', false, 'error', 'insufficient_balance', 'balance', v_card.amount);
  end if;

  v_new := v_card.amount - p_amount;
  update gift_cards
     set amount = v_new,
         status = case when v_new = 0 then 'used' else 'active' end,
         used_by = coalesce(used_by, p_user_id),
         used_at = case when v_new = 0 then now() else used_at end,
         updated_at = now()
   where id = p_gift_card_id;

  insert into gift_card_transactions (gift_card_id, user_id, amount_used, order_reference, reference_id)
  values (p_gift_card_id, p_user_id, p_amount, p_reference_type, p_reference_id);

  return jsonb_build_object('success', true, 'new_balance', v_new);
end;
$$;

revoke all on function public.redeem_gift_card_balance(uuid, integer, uuid, text, text) from public, anon, authenticated;
grant execute on function public.redeem_gift_card_balance(uuid, integer, uuid, text, text) to service_role;
