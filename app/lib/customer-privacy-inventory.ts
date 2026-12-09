import {getDbPool} from './db';
import {ensureDashboard} from './customer-dashboard';
import {ensureOrderNotifications} from './order-notifications';
export async function customerPrivacyInventory(requestId:string,page:number){
 await ensureDashboard();await ensureOrderNotifications();const db=getDbPool();
 // Scope is derived from the recorded request; no email matching or guessed ownership.
 const request=await db.query('SELECT p.id::text,p.customer_id::text AS "customerId",p.kind,p.created_at AS "createdAt",p.resolved_at AS "resolvedAt",c.email,c.blocked_at AS "blockedAt" FROM rpm_customer_privacy_requests p LEFT JOIN rpm_native_customers c ON c.id=p.customer_id WHERE p.id=$1',[requestId]);
 if(!request.rowCount)return null;
 const id=request.rows[0].customerId;
 const [counts,documents,unknown]=await Promise.all([
 db.query(`SELECT
 (SELECT count(*)::int FROM rpm_orders WHERE customer->>'accountId'=$1) AS orders,
 (SELECT count(*)::int FROM rpm_native_sessions WHERE customer_id=$1::bigint AND expires_at>NOW()) AS "activeSessions",
 (SELECT count(*)::int FROM rpm_native_sessions WHERE customer_id=$1::bigint AND expires_at<=NOW()) AS "expiredSessions",
 (SELECT count(*)::int FROM rpm_native_auth_links l JOIN rpm_native_customers c ON c.email=l.email WHERE c.id=$1::bigint AND l.expires_at>NOW()) AS "activeAuthLinks",
 (SELECT count(*)::int FROM rpm_native_auth_links l JOIN rpm_native_customers c ON c.email=l.email WHERE c.id=$1::bigint AND l.expires_at<=NOW()) AS "expiredAuthLinks",
 (SELECT count(*)::int FROM rpm_customer_dyno_preferences WHERE customer_id=$1::bigint) AS "dynoPreferences",
 (SELECT count(*)::int FROM rpm_motolab_grants WHERE customer_id=$1::bigint) AS "motolabGrants",
 (SELECT count(*)::int FROM rpm_motolab_order_drafts WHERE customer_id=$1::bigint) AS "motolabOrderDrafts",
 (SELECT count(*)::int FROM rpm_customer_profile WHERE customer_id=$1::bigint) AS profiles,
 (SELECT count(*)::int FROM rpm_customer_garage WHERE customer_id=$1::bigint) AS parts,
 (SELECT count(*)::int FROM rpm_customer_vehicles WHERE customer_id=$1::bigint) AS vehicles,
 (SELECT count(*)::int FROM rpm_customer_setups s JOIN rpm_customer_vehicles v ON v.id=s.vehicle_id WHERE v.customer_id=$1::bigint) AS setups,
 (SELECT count(*)::int FROM rpm_customer_dyno_runs r JOIN rpm_customer_setups s ON s.id=r.setup_id JOIN rpm_customer_vehicles v ON v.id=s.vehicle_id WHERE v.customer_id=$1::bigint) AS runs,
 (SELECT count(*)::int FROM rpm_partner_jobs WHERE customer_id=$1::bigint) AS "partnerJobs",
 (SELECT count(*)::int FROM rpm_partner_results r JOIN rpm_partner_jobs j ON j.id=r.job_id WHERE j.customer_id=$1::bigint AND r.chart IS NOT NULL) AS "currentCharts",
 (SELECT count(*)::int FROM rpm_partner_result_history h JOIN rpm_partner_jobs j ON j.id=h.job_id WHERE j.customer_id=$1::bigint) AS "archivedResults",
 (SELECT count(*)::int FROM rpm_partner_result_history h JOIN rpm_partner_jobs j ON j.id=h.job_id WHERE j.customer_id=$1::bigint AND h.chart IS NOT NULL) AS "archivedCharts",
 (SELECT count(*)::int FROM rpm_dyno_reviews d JOIN rpm_partner_jobs j ON j.id=d.job_id WHERE j.customer_id=$1::bigint) AS reviews,
 (SELECT count(*)::int FROM rpm_dyno_review_events e JOIN rpm_partner_jobs j ON j.id=e.job_id WHERE j.customer_id=$1::bigint) AS "reviewEvents",
 (SELECT count(*)::int FROM rpm_partner_job_events e JOIN rpm_partner_jobs j ON j.id=e.job_id WHERE j.customer_id=$1::bigint) AS "partnerEvents",
 (SELECT count(*)::int FROM rpm_customer_notifications WHERE customer_id=$1::bigint) AS notifications,
 (SELECT count(*)::int FROM rpm_order_notifications n JOIN rpm_orders o ON o.id=n.order_id WHERE o.customer->>'accountId'=$1 AND n.payload->>'kind' IS DISTINCT FROM 'new_admin') AS "emailNotices",
 (SELECT count(*)::int FROM rpm_native_admin_actions WHERE customer_id=$1::bigint) AS "adminEvents",
 (SELECT count(*)::int FROM rpm_customer_privacy_requests WHERE customer_id=$1::bigint) AS requests`,[id]),
 db.query(`SELECT j.id::text,j.status,j.setup_id IS NOT NULL AS linked,r.revision,r.chart IS NOT NULL AS "hasChart",COALESCE((SELECT jsonb_agg(jsonb_build_object('revision',h.revision,'hasChart',h.chart IS NOT NULL) ORDER BY h.revision) FROM rpm_partner_result_history h WHERE h.job_id=j.id),'[]'::jsonb) AS history FROM rpm_partner_jobs j LEFT JOIN rpm_partner_results r ON r.job_id=j.id WHERE j.customer_id=$1 ORDER BY j.id DESC LIMIT 26 OFFSET $2`,[id,(page-1)*25]),
 db.query('SELECT count(*)::int AS count FROM rpm_partner_jobs WHERE customer_id IS NULL')
 ]);
 return {request:request.rows[0],counts:counts.rows[0],documents:documents.rows.slice(0,25),hasMore:documents.rows.length>25,page,unassignedPartnerJobs:unknown.rows[0].count};
}
