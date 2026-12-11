-- Обезличенный снимок рабочей базы ЛПК от 2026-12-11T11:29Z.
-- Сделан scripts/snapshot-fixture.sh; пароли, логины, сессии и журнал вычищены.
--
-- PostgreSQL database dump
--


-- Dumped from database version 16.15
-- Dumped by pg_dump version 16.15

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: drizzle; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA drizzle;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: __drizzle_migrations; Type: TABLE; Schema: drizzle; Owner: -
--

CREATE TABLE drizzle.__drizzle_migrations (
    id integer NOT NULL,
    hash text NOT NULL,
    created_at bigint
);


--
-- Name: __drizzle_migrations_id_seq; Type: SEQUENCE; Schema: drizzle; Owner: -
--

CREATE SEQUENCE drizzle.__drizzle_migrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: __drizzle_migrations_id_seq; Type: SEQUENCE OWNED BY; Schema: drizzle; Owner: -
--

ALTER SEQUENCE drizzle.__drizzle_migrations_id_seq OWNED BY drizzle.__drizzle_migrations.id;


--
-- Name: audit_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_log (
    id integer NOT NULL,
    user_id integer,
    action text NOT NULL,
    entity text NOT NULL,
    entity_id integer,
    payload text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: audit_log_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.audit_log_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: audit_log_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.audit_log_id_seq OWNED BY public.audit_log.id;


--
-- Name: baselines; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.baselines (
    id integer NOT NULL,
    structure_id integer,
    material_id integer NOT NULL,
    source text NOT NULL,
    revision text NOT NULL,
    design_quantity numeric(14,4),
    purchase_quantity numeric(14,4),
    effective_from date NOT NULL,
    note text,
    tier_id integer,
    CONSTRAINT baselines_source_check CHECK ((source = ANY (ARRAY['estimate'::text, 'contract'::text, 'project'::text]))),
    CONSTRAINT baselines_target_check CHECK (((structure_id IS NOT NULL) OR (tier_id IS NOT NULL)))
);


--
-- Name: baselines_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.baselines_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: baselines_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.baselines_id_seq OWNED BY public.baselines.id;


--
-- Name: closings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.closings (
    id integer NOT NULL,
    period date NOT NULL,
    structure_id integer NOT NULL,
    material_id integer NOT NULL,
    quantity numeric(14,4) NOT NULL,
    design_quantity numeric(14,4),
    revision text,
    document text,
    source text DEFAULT 'manual'::text NOT NULL,
    note text,
    created_by integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: closings_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.closings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: closings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.closings_id_seq OWNED BY public.closings.id;


--
-- Name: deliveries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.deliveries (
    id integer NOT NULL,
    date date NOT NULL,
    material_id integer NOT NULL,
    quantity numeric(14,4) NOT NULL,
    pour_id integer,
    ttn_number text,
    supplier text,
    unit_price numeric(16,2),
    needs_allocation boolean DEFAULT false NOT NULL,
    source text DEFAULT 'manual'::text NOT NULL,
    note text,
    created_by integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    structure_id integer,
    tier_id integer
);


--
-- Name: deliveries_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.deliveries_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: deliveries_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.deliveries_id_seq OWNED BY public.deliveries.id;


--
-- Name: issues; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.issues (
    id integer NOT NULL,
    date date NOT NULL,
    material_id integer NOT NULL,
    quantity numeric(14,4) NOT NULL,
    structure_id integer NOT NULL,
    pour_id integer,
    document text,
    source text DEFAULT 'manual'::text NOT NULL,
    note text,
    created_by integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: issues_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.issues_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: issues_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.issues_id_seq OWNED BY public.issues.id;


--
-- Name: materials; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.materials (
    id integer NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    kind text NOT NULL,
    unit text NOT NULL,
    concrete_class text,
    rebar_diameter integer,
    rebar_class text,
    is_aggregate boolean DEFAULT false NOT NULL,
    aggregate_id integer,
    CONSTRAINT materials_kind_check CHECK ((kind = ANY (ARRAY['concrete'::text, 'rebar'::text])))
);


--
-- Name: materials_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.materials_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: materials_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.materials_id_seq OWNED BY public.materials.id;


--
-- Name: norms; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.norms (
    id integer NOT NULL,
    material_kind text NOT NULL,
    structure_kind text,
    structure_id integer,
    k_loss numeric(6,4) NOT NULL,
    source text NOT NULL,
    note text
);


--
-- Name: norms_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.norms_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: norms_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.norms_id_seq OWNED BY public.norms.id;


--
-- Name: pours; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pours (
    id integer NOT NULL,
    structure_id integer NOT NULL,
    label text NOT NULL,
    poured_at date NOT NULL,
    design_volume_m3 numeric(14,4) NOT NULL,
    concrete_material_id integer NOT NULL,
    status text DEFAULT 'planned'::text NOT NULL,
    note text,
    created_by integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT pours_status_check CHECK ((status = ANY (ARRAY['planned'::text, 'in_progress'::text, 'done'::text])))
);


--
-- Name: pours_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.pours_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: pours_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.pours_id_seq OWNED BY public.pours.id;


--
-- Name: prices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prices (
    id integer NOT NULL,
    material_id integer NOT NULL,
    layer text NOT NULL,
    value numeric(16,2) NOT NULL,
    revision text NOT NULL,
    CONSTRAINT prices_layer_check CHECK ((layer = ANY (ARRAY['cost'::text, 'contract'::text])))
);


--
-- Name: prices_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.prices_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: prices_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.prices_id_seq OWNED BY public.prices.id;


--
-- Name: roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.roles (
    code text NOT NULL,
    name text NOT NULL,
    description text,
    view_sections text[] DEFAULT '{}'::text[] NOT NULL,
    write_sections text[] DEFAULT '{}'::text[] NOT NULL,
    home text NOT NULL,
    is_system boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 100 NOT NULL
);


--
-- Name: sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sessions (
    id integer NOT NULL,
    user_id integer NOT NULL,
    token_hash text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: sessions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sessions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sessions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sessions_id_seq OWNED BY public.sessions.id;


--
-- Name: structures; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.structures (
    id integer NOT NULL,
    parent_id integer,
    code text NOT NULL,
    name text NOT NULL,
    kind text NOT NULL,
    level text,
    estimate_share numeric(6,4),
    sort_order integer DEFAULT 0 NOT NULL,
    tier_id integer
);


--
-- Name: structures_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.structures_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: structures_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.structures_id_seq OWNED BY public.structures.id;


--
-- Name: tiers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tiers (
    id integer NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    stage text NOT NULL,
    level_from text,
    level_to text,
    consumption_from_closings boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL
);


--
-- Name: tiers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tiers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tiers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tiers_id_seq OWNED BY public.tiers.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id integer NOT NULL,
    login text NOT NULL,
    name text NOT NULL,
    role text NOT NULL,
    password_hash text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: __drizzle_migrations id; Type: DEFAULT; Schema: drizzle; Owner: -
--

ALTER TABLE ONLY drizzle.__drizzle_migrations ALTER COLUMN id SET DEFAULT nextval('drizzle.__drizzle_migrations_id_seq'::regclass);


--
-- Name: audit_log id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log ALTER COLUMN id SET DEFAULT nextval('public.audit_log_id_seq'::regclass);


--
-- Name: baselines id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.baselines ALTER COLUMN id SET DEFAULT nextval('public.baselines_id_seq'::regclass);


--
-- Name: closings id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.closings ALTER COLUMN id SET DEFAULT nextval('public.closings_id_seq'::regclass);


--
-- Name: deliveries id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveries ALTER COLUMN id SET DEFAULT nextval('public.deliveries_id_seq'::regclass);


--
-- Name: issues id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.issues ALTER COLUMN id SET DEFAULT nextval('public.issues_id_seq'::regclass);


--
-- Name: materials id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.materials ALTER COLUMN id SET DEFAULT nextval('public.materials_id_seq'::regclass);


--
-- Name: norms id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.norms ALTER COLUMN id SET DEFAULT nextval('public.norms_id_seq'::regclass);


--
-- Name: pours id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pours ALTER COLUMN id SET DEFAULT nextval('public.pours_id_seq'::regclass);


--
-- Name: prices id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prices ALTER COLUMN id SET DEFAULT nextval('public.prices_id_seq'::regclass);


--
-- Name: sessions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions ALTER COLUMN id SET DEFAULT nextval('public.sessions_id_seq'::regclass);


--
-- Name: structures id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.structures ALTER COLUMN id SET DEFAULT nextval('public.structures_id_seq'::regclass);


--
-- Name: tiers id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tiers ALTER COLUMN id SET DEFAULT nextval('public.tiers_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Data for Name: __drizzle_migrations; Type: TABLE DATA; Schema: drizzle; Owner: -
--

INSERT INTO drizzle.__drizzle_migrations VALUES
	(1, 'f7dac61ca8065e1f795aa2ba8ed156acc82a00c4d26e6e091846d5908cd1483e', 1788897237767),
	(2, '74f8d4dfa441406eb6e5bd0e071157c3c3989c9fc18ebfd7a12f57ccb9f2d113', 1793123545355),
	(3, '62293c05319f3f87172c9a1ba1c512e59501630a198b0298bd8c369b38d25d13', 1793125914204),
	(4, 'a5cb25d238d5be49474f0609c056398bd4a7cbc5b584e97616b88956b108c86f', 1793126261078),
	(5, '40ec4e7404624aa850868132c6bcc18b64016a8d2a657e159e3cfd5994e125b0', 1793194431721);


--
-- Data for Name: audit_log; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: baselines; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.baselines VALUES
	(65, 7, 1, 'contract', 'ДС2', 4.8000, 5.0000, '2026-07-31', NULL, NULL),
	(66, 8, 3, 'contract', 'ДС2', 76.3000, 80.1000, '2026-07-31', NULL, NULL),
	(67, 8, 5, 'contract', 'ДС2', 5.0909, 5.6000, '2026-07-31', NULL, NULL),
	(68, 9, 1, 'contract', 'ДС2', 223.0000, 234.0000, '2026-07-31', NULL, NULL),
	(69, 10, 3, 'contract', 'ДС2', 1653.0000, 1736.0000, '2026-07-31', NULL, NULL),
	(70, 10, 5, 'contract', 'ДС2', 110.9091, 122.0000, '2026-07-31', NULL, NULL),
	(71, 11, 4, 'contract', 'ДС2', 813.7500, 854.4000, '2026-07-31', NULL, NULL),
	(72, 11, 5, 'contract', 'ДС2', 203.4545, 223.8000, '2026-07-31', NULL, NULL),
	(73, 12, 4, 'contract', 'ДС2', 4826.0000, 5067.0000, '2026-07-31', NULL, NULL),
	(74, 12, 5, 'contract', 'ДС2', 579.0909, 637.0000, '2026-07-31', NULL, NULL),
	(75, 22, 4, 'contract', 'ДС2', 1656.7160, 1740.0000, '2026-07-31', NULL, NULL),
	(76, 22, 5, 'contract', 'ДС2', 165.4545, 182.0000, '2026-07-31', NULL, NULL),
	(77, 23, 3, 'contract', 'ДС2', 275.0000, 288.8000, '2026-07-31', NULL, NULL),
	(78, 23, 5, 'contract', 'ДС2', 49.5455, 54.5000, '2026-07-31', NULL, NULL),
	(79, 24, 1, 'contract', 'ДС2', 3.0000, 3.2000, '2026-07-31', NULL, NULL),
	(80, 25, 3, 'contract', 'ДС2', 15.0000, 15.8000, '2026-07-31', NULL, NULL),
	(81, 25, 5, 'contract', 'ДС2', 1.8182, 2.0000, '2026-07-31', NULL, NULL),
	(82, 26, 2, 'contract', 'ДС2', 96.1905, 101.0000, '2026-07-31', NULL, NULL),
	(83, 7, 1, 'contract', 'ДС3', 5.9000, 6.2000, '2026-08-31', NULL, NULL),
	(84, 8, 3, 'contract', 'ДС3', 95.6300, 100.4000, '2026-08-31', NULL, NULL),
	(85, 8, 5, 'contract', 'ДС3', 7.2000, 7.9200, '2026-08-31', NULL, NULL),
	(86, 9, 1, 'contract', 'ДС3', 223.0000, 234.0000, '2026-08-31', NULL, NULL),
	(87, 10, 4, 'contract', 'ДС3', 1653.0000, 1736.0000, '2026-08-31', NULL, NULL),
	(88, 10, 5, 'contract', 'ДС3', 195.1818, 214.7000, '2026-08-31', NULL, NULL),
	(89, 11, 4, 'contract', 'ДС3', 813.7500, 854.4000, '2026-08-31', NULL, NULL),
	(90, 11, 5, 'contract', 'ДС3', 203.4545, 223.8000, '2026-08-31', NULL, NULL),
	(91, 12, 4, 'contract', 'ДС3', 4826.0000, 5067.0000, '2026-08-31', NULL, NULL),
	(92, 12, 5, 'contract', 'ДС3', 579.0909, 637.0000, '2026-08-31', NULL, NULL),
	(93, 22, 4, 'contract', 'ДС3', 1656.7200, 1740.0000, '2026-08-31', NULL, NULL),
	(94, 22, 5, 'contract', 'ДС3', 165.4545, 182.0000, '2026-08-31', NULL, NULL),
	(95, 23, 3, 'contract', 'ДС3', 275.0000, 288.8000, '2026-08-31', NULL, NULL),
	(96, 23, 5, 'contract', 'ДС3', 49.5455, 54.5000, '2026-08-31', NULL, NULL),
	(97, 24, 1, 'contract', 'ДС3', 3.0000, 3.2000, '2026-08-31', NULL, NULL),
	(98, 25, 3, 'contract', 'ДС3', 15.0000, 15.8000, '2026-08-31', NULL, NULL),
	(99, 25, 5, 'contract', 'ДС3', 1.8182, 2.0000, '2026-08-31', NULL, NULL),
	(100, 26, 2, 'contract', 'ДС3', 96.1905, 101.0000, '2026-08-31', NULL, NULL),
	(101, 7, 1, 'contract', 'ДС5', 5.9000, 6.2000, '2026-10-31', NULL, NULL),
	(102, 8, 3, 'contract', 'ДС5', 95.6300, 100.4000, '2026-10-31', NULL, NULL),
	(103, 8, 5, 'contract', 'ДС5', 7.2000, 7.9200, '2026-10-31', NULL, NULL),
	(104, 37, 3, 'contract', 'ДС5', 8.0000, 8.5000, '2026-10-31', NULL, NULL),
	(105, 37, 5, 'contract', 'ДС5', 0.8818, 0.9700, '2026-10-31', NULL, NULL),
	(106, 9, 1, 'contract', 'ДС5', 223.0000, 234.0000, '2026-10-31', NULL, NULL),
	(107, 10, 4, 'contract', 'ДС5', 1653.0000, 1736.0000, '2026-10-31', NULL, NULL),
	(108, 10, 5, 'contract', 'ДС5', 195.1818, 214.7000, '2026-10-31', NULL, NULL),
	(109, 11, 4, 'contract', 'ДС5', 813.7500, 854.4000, '2026-10-31', NULL, NULL),
	(110, 11, 5, 'contract', 'ДС5', 203.4545, 223.8000, '2026-10-31', NULL, NULL),
	(111, 12, 4, 'contract', 'ДС5', 4826.0000, 5067.0000, '2026-10-31', NULL, NULL),
	(112, 12, 5, 'contract', 'ДС5', 579.0909, 637.0000, '2026-10-31', NULL, NULL),
	(113, 61, 4, 'contract', 'ДС5', 282.6500, 296.7800, '2026-10-31', NULL, NULL),
	(114, 61, 5, 'contract', 'ДС5', 29.9182, 32.9100, '2026-10-31', NULL, NULL),
	(115, 62, 3, 'contract', 'ДС5', 1886.0000, 1980.0000, '2026-10-31', NULL, NULL),
	(116, 62, 5, 'contract', 'ДС5', 180.2182, 198.2400, '2026-10-31', NULL, NULL),
	(117, 23, 3, 'contract', 'ДС5', 275.0000, 288.8000, '2026-10-31', NULL, NULL),
	(118, 23, 5, 'contract', 'ДС5', 49.5455, 54.5000, '2026-10-31', NULL, NULL),
	(119, 24, 1, 'contract', 'ДС5', 3.0000, 3.2000, '2026-10-31', NULL, NULL),
	(120, 25, 3, 'contract', 'ДС5', 15.0000, 15.8000, '2026-10-31', NULL, NULL),
	(121, 25, 5, 'contract', 'ДС5', 1.8182, 2.0000, '2026-10-31', NULL, NULL),
	(122, 26, 2, 'contract', 'ДС5', 96.1905, 101.0000, '2026-10-31', NULL, NULL),
	(123, 7, 1, 'estimate', 'ресурсная', 4.8000, 5.0000, '2026-06-09', NULL, NULL),
	(124, 8, 3, 'estimate', 'ресурсная', 76.3000, 80.1000, '2026-06-09', NULL, NULL),
	(125, 8, 5, 'estimate', 'ресурсная', 5.0909, 5.6000, '2026-06-09', NULL, NULL),
	(126, 9, 1, 'estimate', 'ресурсная', 223.0000, 234.0000, '2026-06-09', NULL, NULL),
	(127, 10, 3, 'estimate', 'ресурсная', 1653.0000, 1736.0000, '2026-06-09', NULL, NULL),
	(128, 10, 5, 'estimate', 'ресурсная', 110.9091, 122.0000, '2026-06-09', NULL, NULL),
	(129, 11, 4, 'estimate', 'ресурсная', 813.7500, 854.4000, '2026-06-09', NULL, NULL),
	(130, 11, 5, 'estimate', 'ресурсная', 203.4545, 223.8000, '2026-06-09', NULL, NULL),
	(131, 12, 4, 'estimate', 'ресурсная', 4826.0000, 5067.0000, '2026-06-09', NULL, NULL),
	(132, 12, 5, 'estimate', 'ресурсная', 579.0909, 637.0000, '2026-06-09', NULL, NULL),
	(133, 22, 4, 'estimate', 'ресурсная', 1656.7200, 1740.0000, '2026-06-09', NULL, NULL),
	(134, 22, 5, 'estimate', 'ресурсная', 165.4545, 182.0000, '2026-06-09', NULL, NULL),
	(135, 23, 3, 'estimate', 'ресурсная', 275.0000, 288.8000, '2026-06-09', NULL, NULL),
	(136, 23, 5, 'estimate', 'ресурсная', 49.5455, 54.5000, '2026-06-09', NULL, NULL),
	(137, 24, 1, 'estimate', 'ресурсная', 3.0000, 3.2000, '2026-06-09', NULL, NULL),
	(138, 25, 3, 'estimate', 'ресурсная', 15.0000, 15.8000, '2026-06-09', NULL, NULL),
	(139, 25, 5, 'estimate', 'ресурсная', 1.8182, 2.0000, '2026-06-09', NULL, NULL),
	(140, 26, 2, 'estimate', 'ресурсная', 96.1905, 101.0000, '2026-06-09', NULL, NULL),
	(141, 42, 4, 'project', 'КЖ1-01', 75.6600, 79.4430, '2026-09-02', NULL, NULL),
	(142, 63, 3, 'project', 'КЖ1-01', 269.3200, 282.7860, '2026-09-02', NULL, NULL),
	(143, 42, 5, 'project', 'КЖ1-01', 26.2442, 28.8686, '2026-09-02', NULL, NULL),
	(144, 42, 8, 'project', 'КЖ1-01', 1.7109, 1.8820, '2026-09-02', NULL, NULL),
	(145, 42, 20, 'project', 'КЖ1-01', 24.5333, 26.9866, '2026-09-02', NULL, NULL),
	(146, 63, 5, 'project', 'КЖ1-01', 25.7460, 28.3206, '2026-09-02', NULL, NULL),
	(147, 63, 6, 'project', 'КЖ1-01', 1.7321, 1.9053, '2026-09-02', NULL, NULL),
	(148, 63, 9, 'project', 'КЖ1-01', 9.4508, 10.3959, '2026-09-02', NULL, NULL),
	(149, 63, 11, 'project', 'КЖ1-01', 13.0778, 14.3856, '2026-09-02', NULL, NULL),
	(150, 63, 14, 'project', 'КЖ1-01', 1.4853, 1.6338, '2026-09-02', NULL, NULL),
	(151, 42, 4, 'project', 'КЖ1 изм. 8', 74.1400, 77.8470, '2026-10-21', NULL, NULL),
	(152, 43, 4, 'project', 'КЖ1 изм. 8', 74.1400, 77.8470, '2026-10-21', NULL, NULL),
	(153, 44, 4, 'project', 'КЖ1 изм. 8', 56.7800, 59.6190, '2026-10-21', NULL, NULL),
	(154, 45, 4, 'project', 'КЖ1 изм. 8', 74.1400, 77.8470, '2026-10-21', NULL, NULL),
	(155, 46, 4, 'project', 'КЖ1 изм. 8', 74.1400, 77.8470, '2026-10-21', NULL, NULL),
	(156, 47, 4, 'project', 'КЖ1 изм. 8', 74.1400, 77.8470, '2026-10-21', NULL, NULL),
	(157, 48, 4, 'project', 'КЖ1 изм. 8', 53.8100, 56.5005, '2026-10-21', NULL, NULL),
	(158, 49, 4, 'project', 'КЖ1 изм. 8', 74.1400, 77.8470, '2026-10-21', NULL, NULL),
	(159, 52, 4, 'project', 'КЖ1 изм. 8', 505.5900, 530.8695, '2026-10-21', NULL, NULL),
	(160, 53, 4, 'project', 'КЖ1 изм. 8', 488.4500, 512.8725, '2026-10-21', NULL, NULL),
	(161, 54, 4, 'project', 'КЖ1 изм. 8', 488.7800, 513.2190, '2026-10-21', NULL, NULL),
	(162, 55, 4, 'project', 'КЖ1 изм. 8', 492.1100, 516.7155, '2026-10-21', NULL, NULL),
	(163, 56, 4, 'project', 'КЖ1 изм. 8', 492.1100, 516.7155, '2026-10-21', NULL, NULL),
	(164, 57, 4, 'project', 'КЖ1 изм. 8', 488.7000, 513.1350, '2026-10-21', NULL, NULL),
	(165, 58, 4, 'project', 'КЖ1 изм. 8', 487.6500, 512.0325, '2026-10-21', NULL, NULL),
	(166, 59, 4, 'project', 'КЖ1 изм. 8', 517.2700, 543.1335, '2026-10-21', NULL, NULL),
	(167, 63, 3, 'project', 'КЖ1 изм. 8', 264.5800, 277.8090, '2026-10-21', NULL, NULL),
	(168, 64, 3, 'project', 'КЖ1 изм. 8', 251.7800, 264.3690, '2026-10-21', NULL, NULL),
	(169, 65, 3, 'project', 'КЖ1 изм. 8', 188.9400, 198.3870, '2026-10-21', NULL, NULL),
	(170, 66, 3, 'project', 'КЖ1 изм. 8', 253.9800, 266.6790, '2026-10-21', NULL, NULL),
	(171, 67, 3, 'project', 'КЖ1 изм. 8', 254.3400, 267.0570, '2026-10-21', NULL, NULL),
	(172, 68, 3, 'project', 'КЖ1 изм. 8', 254.3200, 267.0360, '2026-10-21', NULL, NULL),
	(173, 69, 3, 'project', 'КЖ1 изм. 8', 199.1500, 209.1075, '2026-10-21', NULL, NULL),
	(174, 70, 3, 'project', 'КЖ1 изм. 8', 211.9500, 222.5475, '2026-10-21', NULL, NULL),
	(175, 71, 3, 'project', 'КЖ1 изм. 8', 148.0300, 155.4315, '2026-10-21', NULL, NULL),
	(176, 74, 3, 'project', 'КЖ1 изм. 8', 53.3400, 56.0070, '2026-10-21', NULL, NULL),
	(177, 75, 3, 'project', 'КЖ1 изм. 8', 59.1000, 62.0550, '2026-10-21', NULL, NULL),
	(178, 42, 5, 'project', 'КЖ1 изм. 8', 27.3593, 30.0952, '2026-10-21', NULL, NULL),
	(179, 42, 8, 'project', 'КЖ1 изм. 8', 2.8260, 3.1086, '2026-10-21', NULL, NULL),
	(180, 42, 20, 'project', 'КЖ1 изм. 8', 24.5333, 26.9866, '2026-10-21', NULL, NULL),
	(181, 43, 5, 'project', 'КЖ1 изм. 8', 27.3580, 30.0938, '2026-10-21', NULL, NULL),
	(182, 43, 8, 'project', 'КЖ1 изм. 8', 2.8247, 3.1072, '2026-10-21', NULL, NULL),
	(183, 43, 20, 'project', 'КЖ1 изм. 8', 24.5333, 26.9866, '2026-10-21', NULL, NULL),
	(184, 44, 5, 'project', 'КЖ1 изм. 8', 20.3142, 22.3456, '2026-10-21', NULL, NULL),
	(185, 44, 8, 'project', 'КЖ1 изм. 8', 2.1184, 2.3302, '2026-10-21', NULL, NULL),
	(186, 44, 20, 'project', 'КЖ1 изм. 8', 18.1958, 20.0154, '2026-10-21', NULL, NULL),
	(187, 45, 5, 'project', 'КЖ1 изм. 8', 27.3580, 30.0938, '2026-10-21', NULL, NULL),
	(188, 45, 8, 'project', 'КЖ1 изм. 8', 2.8247, 3.1072, '2026-10-21', NULL, NULL),
	(189, 45, 20, 'project', 'КЖ1 изм. 8', 24.5333, 26.9866, '2026-10-21', NULL, NULL),
	(190, 46, 5, 'project', 'КЖ1 изм. 8', 27.3580, 30.0938, '2026-10-21', NULL, NULL),
	(191, 46, 8, 'project', 'КЖ1 изм. 8', 2.8247, 3.1072, '2026-10-21', NULL, NULL),
	(192, 46, 20, 'project', 'КЖ1 изм. 8', 24.5333, 26.9866, '2026-10-21', NULL, NULL),
	(193, 47, 5, 'project', 'КЖ1 изм. 8', 27.3580, 30.0938, '2026-10-21', NULL, NULL),
	(194, 47, 8, 'project', 'КЖ1 изм. 8', 2.8247, 3.1072, '2026-10-21', NULL, NULL),
	(195, 47, 20, 'project', 'КЖ1 изм. 8', 24.5333, 26.9866, '2026-10-21', NULL, NULL),
	(196, 52, 5, 'project', 'КЖ1 изм. 8', 62.0476, 68.2524, '2026-10-21', NULL, NULL),
	(197, 52, 6, 'project', 'КЖ1 изм. 8', 0.0067, 0.0074, '2026-10-21', NULL, NULL),
	(198, 52, 8, 'project', 'КЖ1 изм. 8', 1.9758, 2.1734, '2026-10-21', NULL, NULL),
	(199, 52, 9, 'project', 'КЖ1 изм. 8', 1.1176, 1.2294, '2026-10-21', NULL, NULL),
	(200, 52, 11, 'project', 'КЖ1 изм. 8', 54.9041, 60.3945, '2026-10-21', NULL, NULL),
	(201, 52, 14, 'project', 'КЖ1 изм. 8', 2.8043, 3.0847, '2026-10-21', NULL, NULL),
	(202, 52, 20, 'project', 'КЖ1 изм. 8', 1.2391, 1.3630, '2026-10-21', NULL, NULL),
	(203, 53, 5, 'project', 'КЖ1 изм. 8', 60.8090, 66.8899, '2026-10-21', NULL, NULL),
	(204, 53, 6, 'project', 'КЖ1 изм. 8', 0.0067, 0.0074, '2026-10-21', NULL, NULL),
	(205, 53, 8, 'project', 'КЖ1 изм. 8', 1.9758, 2.1734, '2026-10-21', NULL, NULL),
	(206, 53, 9, 'project', 'КЖ1 изм. 8', 1.1176, 1.2294, '2026-10-21', NULL, NULL),
	(207, 53, 11, 'project', 'КЖ1 изм. 8', 52.5413, 57.7954, '2026-10-21', NULL, NULL),
	(208, 53, 14, 'project', 'КЖ1 изм. 8', 3.9298, 4.3228, '2026-10-21', NULL, NULL),
	(209, 53, 20, 'project', 'КЖ1 изм. 8', 1.2378, 1.3616, '2026-10-21', NULL, NULL),
	(210, 54, 5, 'project', 'КЖ1 изм. 8', 60.8238, 66.9062, '2026-10-21', NULL, NULL),
	(211, 54, 6, 'project', 'КЖ1 изм. 8', 0.0067, 0.0074, '2026-10-21', NULL, NULL),
	(212, 54, 8, 'project', 'КЖ1 изм. 8', 1.9758, 2.1734, '2026-10-21', NULL, NULL),
	(213, 54, 9, 'project', 'КЖ1 изм. 8', 1.1176, 1.2294, '2026-10-21', NULL, NULL),
	(214, 54, 11, 'project', 'КЖ1 изм. 8', 52.6107, 57.8718, '2026-10-21', NULL, NULL),
	(215, 54, 14, 'project', 'КЖ1 изм. 8', 3.8739, 4.2613, '2026-10-21', NULL, NULL),
	(216, 54, 20, 'project', 'КЖ1 изм. 8', 1.2391, 1.3630, '2026-10-21', NULL, NULL),
	(217, 55, 5, 'project', 'КЖ1 изм. 8', 61.0669, 67.1736, '2026-10-21', NULL, NULL),
	(218, 55, 6, 'project', 'КЖ1 изм. 8', 0.0067, 0.0074, '2026-10-21', NULL, NULL),
	(219, 55, 8, 'project', 'КЖ1 изм. 8', 1.9758, 2.1734, '2026-10-21', NULL, NULL),
	(220, 55, 9, 'project', 'КЖ1 изм. 8', 1.1176, 1.2294, '2026-10-21', NULL, NULL),
	(221, 55, 11, 'project', 'КЖ1 изм. 8', 52.9225, 58.2148, '2026-10-21', NULL, NULL),
	(222, 55, 14, 'project', 'КЖ1 изм. 8', 3.8052, 4.1857, '2026-10-21', NULL, NULL),
	(223, 55, 20, 'project', 'КЖ1 изм. 8', 1.2391, 1.3630, '2026-10-21', NULL, NULL),
	(224, 56, 5, 'project', 'КЖ1 изм. 8', 61.0669, 67.1736, '2026-10-21', NULL, NULL),
	(225, 56, 6, 'project', 'КЖ1 изм. 8', 0.0067, 0.0074, '2026-10-21', NULL, NULL),
	(226, 56, 8, 'project', 'КЖ1 изм. 8', 1.9758, 2.1734, '2026-10-21', NULL, NULL),
	(227, 56, 9, 'project', 'КЖ1 изм. 8', 1.1176, 1.2294, '2026-10-21', NULL, NULL),
	(228, 56, 11, 'project', 'КЖ1 изм. 8', 52.9225, 58.2148, '2026-10-21', NULL, NULL),
	(229, 56, 14, 'project', 'КЖ1 изм. 8', 3.8052, 4.1857, '2026-10-21', NULL, NULL),
	(230, 56, 20, 'project', 'КЖ1 изм. 8', 1.2391, 1.3630, '2026-10-21', NULL, NULL),
	(231, 57, 5, 'project', 'КЖ1 изм. 8', 60.7908, 66.8699, '2026-10-21', NULL, NULL),
	(232, 57, 6, 'project', 'КЖ1 изм. 8', 0.0067, 0.0074, '2026-10-21', NULL, NULL),
	(233, 57, 8, 'project', 'КЖ1 изм. 8', 1.9758, 2.1734, '2026-10-21', NULL, NULL),
	(234, 57, 9, 'project', 'КЖ1 изм. 8', 1.1176, 1.2294, '2026-10-21', NULL, NULL),
	(235, 57, 11, 'project', 'КЖ1 изм. 8', 52.6006, 57.8607, '2026-10-21', NULL, NULL),
	(236, 57, 14, 'project', 'КЖ1 изм. 8', 3.8510, 4.2361, '2026-10-21', NULL, NULL),
	(237, 57, 20, 'project', 'КЖ1 изм. 8', 1.2391, 1.3630, '2026-10-21', NULL, NULL),
	(238, 59, 5, 'project', 'КЖ1 изм. 8', 60.8701, 66.9571, '2026-10-21', NULL, NULL),
	(239, 59, 8, 'project', 'КЖ1 изм. 8', 1.9758, 2.1734, '2026-10-21', NULL, NULL),
	(240, 59, 7, 'project', 'КЖ1 изм. 8', 0.1074, 0.1181, '2026-10-21', NULL, NULL),
	(241, 59, 11, 'project', 'КЖ1 изм. 8', 54.3376, 59.7714, '2026-10-21', NULL, NULL),
	(242, 59, 14, 'project', 'КЖ1 изм. 8', 3.2102, 3.5312, '2026-10-21', NULL, NULL),
	(243, 59, 20, 'project', 'КЖ1 изм. 8', 1.2391, 1.3630, '2026-10-21', NULL, NULL),
	(244, 63, 5, 'project', 'КЖ1 изм. 8', 25.7513, 28.3264, '2026-10-21', NULL, NULL),
	(245, 63, 6, 'project', 'КЖ1 изм. 8', 1.7321, 1.9053, '2026-10-21', NULL, NULL),
	(246, 63, 9, 'project', 'КЖ1 изм. 8', 9.4495, 10.3945, '2026-10-21', NULL, NULL),
	(247, 63, 11, 'project', 'КЖ1 изм. 8', 13.0844, 14.3928, '2026-10-21', NULL, NULL),
	(248, 63, 14, 'project', 'КЖ1 изм. 8', 1.4853, 1.6338, '2026-10-21', NULL, NULL),
	(249, 64, 5, 'project', 'КЖ1 изм. 8', 30.6103, 33.6713, '2026-10-21', NULL, NULL),
	(250, 64, 6, 'project', 'КЖ1 изм. 8', 1.7417, 1.9159, '2026-10-21', NULL, NULL),
	(251, 64, 9, 'project', 'КЖ1 изм. 8', 6.4561, 7.1017, '2026-10-21', NULL, NULL),
	(252, 64, 11, 'project', 'КЖ1 изм. 8', 20.6685, 22.7354, '2026-10-21', NULL, NULL),
	(253, 64, 14, 'project', 'КЖ1 изм. 8', 1.7440, 1.9184, '2026-10-21', NULL, NULL),
	(254, 65, 5, 'project', 'КЖ1 изм. 8', 22.7532, 25.0285, '2026-10-21', NULL, NULL),
	(255, 65, 6, 'project', 'КЖ1 изм. 8', 1.2081, 1.3289, '2026-10-21', NULL, NULL),
	(256, 65, 9, 'project', 'КЖ1 изм. 8', 4.5686, 5.0255, '2026-10-21', NULL, NULL),
	(257, 65, 11, 'project', 'КЖ1 изм. 8', 16.0166, 17.6183, '2026-10-21', NULL, NULL),
	(258, 65, 14, 'project', 'КЖ1 изм. 8', 0.9599, 1.0559, '2026-10-21', NULL, NULL),
	(259, 66, 5, 'project', 'КЖ1 изм. 8', 28.7118, 31.5830, '2026-10-21', NULL, NULL),
	(260, 66, 6, 'project', 'КЖ1 изм. 8', 1.7417, 1.9159, '2026-10-21', NULL, NULL),
	(261, 66, 9, 'project', 'КЖ1 изм. 8', 5.9948, 6.5943, '2026-10-21', NULL, NULL),
	(262, 66, 11, 'project', 'КЖ1 изм. 8', 19.7689, 21.7458, '2026-10-21', NULL, NULL),
	(263, 66, 14, 'project', 'КЖ1 изм. 8', 1.2064, 1.3270, '2026-10-21', NULL, NULL),
	(264, 67, 5, 'project', 'КЖ1 изм. 8', 29.2388, 32.1627, '2026-10-21', NULL, NULL);
INSERT INTO public.baselines VALUES
	(265, 67, 6, 'project', 'КЖ1 изм. 8', 1.7417, 1.9159, '2026-10-21', NULL, NULL),
	(266, 67, 9, 'project', 'КЖ1 изм. 8', 6.2188, 6.8407, '2026-10-21', NULL, NULL),
	(267, 67, 11, 'project', 'КЖ1 изм. 8', 20.0719, 22.0791, '2026-10-21', NULL, NULL),
	(268, 67, 14, 'project', 'КЖ1 изм. 8', 1.2064, 1.3270, '2026-10-21', NULL, NULL),
	(269, 68, 5, 'project', 'КЖ1 изм. 8', 29.2164, 32.1380, '2026-10-21', NULL, NULL),
	(270, 68, 6, 'project', 'КЖ1 изм. 8', 1.7417, 1.9159, '2026-10-21', NULL, NULL),
	(271, 68, 9, 'project', 'КЖ1 изм. 8', 6.2505, 6.8756, '2026-10-21', NULL, NULL),
	(272, 68, 11, 'project', 'КЖ1 изм. 8', 20.0178, 22.0196, '2026-10-21', NULL, NULL),
	(273, 68, 14, 'project', 'КЖ1 изм. 8', 1.2064, 1.3270, '2026-10-21', NULL, NULL),
	(274, 74, 5, 'project', 'КЖ1 изм. 8', 8.5692, 9.4261, '2026-10-21', NULL, NULL),
	(275, 74, 6, 'project', 'КЖ1 изм. 8', 0.4184, 0.4602, '2026-10-21', NULL, NULL),
	(276, 74, 7, 'project', 'КЖ1 изм. 8', 0.6048, 0.6653, '2026-10-21', NULL, NULL),
	(277, 74, 9, 'project', 'КЖ1 изм. 8', 1.2962, 1.4258, '2026-10-21', NULL, NULL),
	(278, 74, 11, 'project', 'КЖ1 изм. 8', 4.2153, 4.6368, '2026-10-21', NULL, NULL),
	(279, 74, 14, 'project', 'КЖ1 изм. 8', 2.0345, 2.2380, '2026-10-21', NULL, NULL),
	(280, 75, 5, 'project', 'КЖ1 изм. 8', 8.6232, 9.4855, '2026-10-21', NULL, NULL),
	(281, 75, 6, 'project', 'КЖ1 изм. 8', 0.4184, 0.4602, '2026-10-21', NULL, NULL),
	(282, 75, 7, 'project', 'КЖ1 изм. 8', 0.6048, 0.6653, '2026-10-21', NULL, NULL),
	(283, 75, 9, 'project', 'КЖ1 изм. 8', 1.3101, 1.4411, '2026-10-21', NULL, NULL),
	(284, 75, 11, 'project', 'КЖ1 изм. 8', 4.2554, 4.6809, '2026-10-21', NULL, NULL),
	(285, 75, 14, 'project', 'КЖ1 изм. 8', 2.0345, 2.2380, '2026-10-21', NULL, NULL),
	(286, 73, 3, 'project', 'КЖ0 (лист «приходы»)', 7.0900, 7.4445, '2026-10-27', NULL, NULL),
	(287, 73, 5, 'project', 'КЖ0 (лист «приходы»)', 1.2130, 1.3343, '2026-10-27', NULL, NULL),
	(288, 73, 6, 'project', 'КЖ0 (лист «приходы»)', 0.0400, 0.0440, '2026-10-27', NULL, NULL),
	(289, 73, 7, 'project', 'КЖ0 (лист «приходы»)', 0.1260, 0.1386, '2026-10-27', NULL, NULL),
	(290, 73, 9, 'project', 'КЖ0 (лист «приходы»)', 0.2600, 0.2860, '2026-10-27', NULL, NULL),
	(291, 73, 11, 'project', 'КЖ0 (лист «приходы»)', 0.5970, 0.6567, '2026-10-27', NULL, NULL),
	(292, 73, 14, 'project', 'КЖ0 (лист «приходы»)', 0.1900, 0.2090, '2026-10-27', NULL, NULL),
	(293, NULL, 4, 'project', 'КЖ0 (лист «приходы»)', 2364.9500, 2483.1975, '2026-10-27', NULL, 1),
	(294, NULL, 1, 'project', 'КЖ0 (лист «приходы»)', 207.5000, 217.8750, '2026-10-27', NULL, 1),
	(295, NULL, 2, 'project', 'КЖ0 (лист «приходы»)', 8.8200, 9.2610, '2026-10-27', NULL, 1),
	(296, NULL, 6, 'project', 'КЖ0 (лист «приходы»)', 1.8090, 1.9899, '2026-10-27', NULL, 1),
	(297, NULL, 7, 'project', 'КЖ0 (лист «приходы»)', 0.3700, 0.4070, '2026-10-27', NULL, 1),
	(298, NULL, 8, 'project', 'КЖ0 (лист «приходы»)', 1.1680, 1.2848, '2026-10-27', NULL, 1),
	(299, NULL, 9, 'project', 'КЖ0 (лист «приходы»)', 19.6000, 21.5600, '2026-10-27', NULL, 1),
	(300, NULL, 11, 'project', 'КЖ0 (лист «приходы»)', 161.6530, 177.8183, '2026-10-27', NULL, 1),
	(301, NULL, 12, 'project', 'КЖ0 (лист «приходы»)', 2.1400, 2.3540, '2026-10-27', NULL, 1),
	(302, NULL, 13, 'project', 'КЖ0 (лист «приходы»)', 2.1380, 2.3518, '2026-10-27', NULL, 1),
	(303, NULL, 14, 'project', 'КЖ0 (лист «приходы»)', 2.6500, 2.9150, '2026-10-27', NULL, 1),
	(304, NULL, 16, 'project', 'КЖ0 (лист «приходы»)', 7.8860, 8.6746, '2026-10-27', NULL, 1),
	(305, NULL, 17, 'project', 'КЖ0 (лист «приходы»)', 0.1000, 0.1100, '2026-10-27', NULL, 1),
	(306, NULL, 18, 'project', 'КЖ0 (лист «приходы»)', 87.5660, 96.3226, '2026-10-27', NULL, 1),
	(307, NULL, 20, 'project', 'КЖ0 (лист «приходы»)', 22.0860, 24.2946, '2026-10-27', NULL, 1);


--
-- Data for Name: closings; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.closings VALUES
	(1, '2026-07-31', 7, 1, 5.0000, 4.8000, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.204269+00'),
	(2, '2026-08-31', 7, 1, 1.2000, 1.1000, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.215253+00'),
	(3, '2026-07-31', 8, 3, 80.1000, 76.3000, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.219898+00'),
	(4, '2026-08-31', 8, 3, 20.3000, 19.3300, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.224315+00'),
	(5, '2026-07-31', 8, 5, 5.6000, NULL, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.230372+00'),
	(6, '2026-08-31', 8, 5, 2.3200, NULL, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.235194+00'),
	(9, '2026-07-31', 9, 1, 166.7000, 158.7700, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.252249+00'),
	(10, '2026-08-31', 9, 1, 51.1700, 48.7300, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.254985+00'),
	(11, '2026-08-31', 10, 4, 1118.2000, 1065.0000, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.258007+00'),
	(12, '2026-09-30', 10, 4, 480.4600, 457.5800, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.267903+00'),
	(13, '2026-08-31', 10, 5, 148.0000, NULL, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.27141+00'),
	(14, '2026-09-30', 10, 5, 66.7000, NULL, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.276101+00'),
	(15, '2026-08-31', 41, 4, 25.4100, 24.2000, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.281369+00'),
	(16, '2026-09-30', 41, 4, 22.2700, 21.2100, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.288503+00'),
	(18, '2026-08-31', 41, 5, 8.8400, NULL, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.294494+00'),
	(19, '2026-09-30', 41, 5, 9.9200, NULL, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.297683+00'),
	(21, '2026-09-30', 51, 4, 524.2700, 499.3100, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.312221+00'),
	(23, '2026-09-30', 51, 5, 67.9000, NULL, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.321606+00'),
	(25, '2026-08-31', 61, 4, 131.5000, 125.3000, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.333768+00'),
	(26, '2026-09-30', 61, 4, 165.2000, 157.3500, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.336319+00'),
	(27, '2026-08-31', 61, 5, 13.2000, NULL, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.33906+00'),
	(28, '2026-09-30', 61, 5, 19.7100, NULL, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.341518+00'),
	(31, '2026-08-31', 25, 3, 15.8000, 15.0000, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.350192+00'),
	(32, '2026-08-31', 25, 5, 2.0000, NULL, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, NULL, '2026-10-27 18:18:20.352904+00'),
	(33, '2026-10-31', 37, 3, 8.4000, 8.0000, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, 5, '2026-10-28 13:59:49.653296+00'),
	(34, '2026-10-31', 37, 5, 0.9700, NULL, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, 5, '2026-10-28 13:59:49.653296+00'),
	(35, '2026-10-31', 42, 4, 77.8500, 74.1400, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, 5, '2026-10-28 13:59:49.653296+00'),
	(36, '2026-10-31', 42, 5, 30.0900, NULL, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, 5, '2026-10-28 13:59:49.653296+00'),
	(37, '2026-10-31', 52, 4, 530.8700, 505.5900, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, 5, '2026-10-28 13:59:49.653296+00'),
	(38, '2026-10-31', 52, 5, 68.2500, NULL, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, 5, '2026-10-28 13:59:49.653296+00'),
	(39, '2026-10-31', 63, 3, 277.8000, 264.5800, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, 5, '2026-10-28 13:59:49.653296+00'),
	(40, '2026-10-31', 63, 5, 27.3300, NULL, 'ДС5', 'КС-6а ДС5', 'ks6a', NULL, 5, '2026-10-28 13:59:49.653296+00');


--
-- Data for Name: deliveries; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.deliveries VALUES
	(67, '2026-07-25', 4, 601.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.358073+00', NULL, 1),
	(68, '2026-07-30', 4, 479.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.360382+00', NULL, 1),
	(69, '2026-08-01', 4, 27.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.36221+00', NULL, 1),
	(70, '2026-08-03', 4, 13.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.363933+00', NULL, 1),
	(71, '2026-08-04', 4, 2.7000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.365475+00', NULL, 1),
	(72, '2026-08-05', 4, 39.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.367161+00', NULL, 1),
	(73, '2026-08-07', 4, 30.2000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.368973+00', NULL, 1),
	(74, '2026-08-08', 4, 12.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.37055+00', NULL, 1),
	(75, '2026-08-10', 4, 3.6000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.372047+00', NULL, 1),
	(76, '2026-08-11', 4, 30.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.373658+00', NULL, 1),
	(77, '2026-08-12', 4, 1.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.37487+00', NULL, 1),
	(78, '2026-08-14', 4, 26.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.376235+00', NULL, 1),
	(79, '2026-08-16', 4, 172.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.377507+00', NULL, 1),
	(80, '2026-08-19', 4, 19.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.379285+00', NULL, 1),
	(81, '2026-08-20', 4, 327.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.380908+00', NULL, 1),
	(82, '2026-08-22', 4, 34.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.383773+00', NULL, 1),
	(83, '2026-08-23', 4, 3.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.38574+00', NULL, 1),
	(84, '2026-08-31', 4, 380.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.387476+00', NULL, 1),
	(85, '2026-09-02', 4, 136.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.38966+00', NULL, 1),
	(86, '2026-06-30', 1, 60.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.391789+00', NULL, 1),
	(87, '2026-07-03', 1, 40.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.393378+00', NULL, 1),
	(88, '2026-07-06', 1, 36.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.397596+00', NULL, 1),
	(89, '2026-07-11', 1, 48.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.399714+00', NULL, 1),
	(90, '2026-07-15', 1, 18.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.401404+00', NULL, 1),
	(91, '2026-07-16', 1, 3.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.403216+00', NULL, 1),
	(92, '2026-07-17', 1, 4.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.405006+00', NULL, 1),
	(93, '2026-07-18', 1, 2.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.408179+00', NULL, 1),
	(94, '2026-07-21', 1, 6.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.410233+00', NULL, 1),
	(95, '2026-08-09', 1, 15.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.411998+00', NULL, 1),
	(96, '2026-08-11', 1, 29.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.413515+00', NULL, 1),
	(97, '2026-08-12', 1, 11.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.415304+00', NULL, 1),
	(98, '2026-09-05', 2, 2.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.416926+00', NULL, 1),
	(99, '2026-09-13', 2, 1.7000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.418858+00', NULL, 1),
	(100, '2026-07-28', 6, 2.1000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.420879+00', NULL, 1),
	(101, '2026-07-11', 9, 8.7980, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.422335+00', NULL, 1),
	(102, '2026-07-28', 9, 11.3700, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.424819+00', NULL, 1),
	(103, '2026-08-24', 9, 1.2250, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.427887+00', NULL, 1),
	(104, '2026-07-11', 11, 38.7980, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.430035+00', NULL, 1),
	(105, '2026-07-15', 11, 19.9900, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.432001+00', NULL, 1),
	(106, '2026-07-16', 11, 20.9800, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.434134+00', NULL, 1),
	(107, '2026-07-18', 11, 0.6050, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.435794+00', NULL, 1),
	(108, '2026-07-28', 11, 19.4400, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.437744+00', NULL, 1),
	(109, '2026-08-24', 11, 15.5100, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.439154+00', NULL, 1),
	(110, '2026-08-25', 11, 19.9800, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.441009+00', NULL, 1),
	(111, '2026-08-26', 11, 19.9750, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.444679+00', NULL, 1),
	(112, '2026-08-28', 11, 19.9800, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.446776+00', NULL, 1),
	(113, '2026-07-18', 13, 2.3350, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.448225+00', NULL, 1),
	(114, '2026-07-11', 14, 0.6100, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.449959+00', NULL, 1),
	(115, '2026-07-28', 14, 0.6500, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.451762+00', NULL, 1),
	(116, '2026-08-24', 14, 1.6800, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.453506+00', NULL, 1),
	(117, '2026-07-11', 16, 7.9700, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.455227+00', NULL, 1),
	(118, '2026-07-28', 17, 0.1400, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.456897+00', NULL, 1),
	(119, '2026-07-11', 18, 20.3040, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.458332+00', NULL, 1),
	(120, '2026-07-14', 18, 19.6300, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.465669+00', NULL, 1),
	(121, '2026-07-15', 18, 39.8700, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.46975+00', NULL, 1),
	(122, '2026-07-18', 18, 11.7650, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.473603+00', NULL, 1),
	(123, '2026-07-18', 20, 6.3550, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.479005+00', NULL, 1),
	(124, '2026-07-28', 20, 17.9600, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус KJ0', NULL, '2026-10-27 18:18:20.483877+00', NULL, 1),
	(125, '2026-10-19', 3, 7.7000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-stairs-KJ0', NULL, '2026-10-27 18:18:20.487339+00', 73, 1),
	(126, '2026-09-06', 4, 3.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.490541+00', NULL, 2),
	(127, '2026-09-08', 4, 47.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.492937+00', NULL, 2),
	(128, '2026-09-10', 4, 4.2000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.497703+00', NULL, 2),
	(129, '2026-09-11', 4, 5.6000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.499787+00', NULL, 2),
	(130, '2026-09-13', 4, 5.6000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.50213+00', NULL, 2),
	(131, '2026-09-14', 4, 5.6000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.505661+00', NULL, 2),
	(132, '2026-09-16', 4, 8.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.508541+00', NULL, 2),
	(133, '2026-09-18', 4, 8.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.512236+00', NULL, 2),
	(134, '2026-09-19', 4, 8.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.515669+00', NULL, 2),
	(135, '2026-09-20', 4, 10.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.518235+00', NULL, 2),
	(136, '2026-09-21', 4, 184.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.520759+00', NULL, 2),
	(137, '2026-09-25', 4, 175.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.524314+00', NULL, 2),
	(138, '2026-09-29', 4, 167.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.527713+00', NULL, 2),
	(139, '2026-09-09', 3, 30.6000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.54054+00', NULL, 2),
	(140, '2026-09-11', 3, 24.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.543657+00', NULL, 2),
	(141, '2026-09-12', 3, 18.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.546981+00', NULL, 2),
	(142, '2026-09-13', 3, 27.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.549357+00', NULL, 2),
	(143, '2026-09-14', 3, 18.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.551677+00', NULL, 2),
	(144, '2026-09-15', 3, 23.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.55347+00', NULL, 2),
	(145, '2026-09-16', 3, 31.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.555056+00', NULL, 2),
	(146, '2026-09-18', 3, 35.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.556667+00', NULL, 2),
	(147, '2026-09-21', 3, 24.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.558402+00', NULL, 2),
	(148, '2026-09-05', 6, 1.9000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.560094+00', NULL, 2),
	(149, '2026-09-05', 8, 1.9000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.561787+00', NULL, 2),
	(150, '2026-09-19', 8, 1.7850, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.565151+00', NULL, 2),
	(151, '2026-09-05', 9, 10.3950, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.567742+00', NULL, 2),
	(152, '2026-09-05', 11, 13.8300, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.570009+00', NULL, 2),
	(153, '2026-09-19', 11, 9.8960, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.57249+00', NULL, 2),
	(154, '2026-09-22', 11, 12.5300, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.574406+00', NULL, 2),
	(155, '2026-09-26', 11, 20.1900, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.577032+00', NULL, 2),
	(156, '2026-09-05', 14, 1.6350, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.579415+00', NULL, 2),
	(157, '2026-09-19', 14, 2.6580, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.581437+00', NULL, 2),
	(158, '2026-09-05', 20, 27.2300, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: ярус T1', NULL, '2026-10-27 18:18:20.583087+00', NULL, 2),
	(159, '2026-10-24', 3, 5.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-stairs-T1', NULL, '2026-10-27 18:18:20.591188+00', 74, 2),
	(160, '2026-10-19', 6, 0.4200, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-stairs-T1', NULL, '2026-10-27 18:18:20.596273+00', 74, 2),
	(161, '2026-10-27', 7, 0.8000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-stairs-T1', NULL, '2026-10-27 18:18:20.598819+00', 74, 2),
	(162, '2026-10-27', 9, 1.3000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-stairs-T1', NULL, '2026-10-27 18:18:20.604537+00', 74, 2),
	(163, '2026-10-27', 14, 2.3000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-stairs-T1', NULL, '2026-10-27 18:18:20.606944+00', 74, 2),
	(164, '2026-10-08', 4, 183.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T2', NULL, '2026-10-27 18:18:20.609846+00', 53, 3),
	(165, '2026-10-14', 4, 150.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T2', NULL, '2026-10-27 18:18:20.615674+00', 53, 3),
	(166, '2026-10-19', 4, 176.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T2', NULL, '2026-10-27 18:18:20.620296+00', 53, 3),
	(167, '2026-09-19', 8, 1.9800, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T2', NULL, '2026-10-27 18:18:20.62472+00', 53, 3),
	(168, '2026-09-22', 9, 1.1200, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T2', NULL, '2026-10-27 18:18:20.626508+00', 53, 3),
	(169, '2026-09-30', 11, 27.3000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T2', NULL, '2026-10-27 18:18:20.629952+00', 53, 3),
	(170, '2026-10-13', 11, 13.4600, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T2', NULL, '2026-10-27 18:18:20.63213+00', 53, 3),
	(171, '2026-09-29', 14, 4.3500, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T2', NULL, '2026-10-27 18:18:20.634434+00', 53, 3),
	(172, '2026-09-29', 3, 40.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T2', NULL, '2026-10-27 18:18:20.636227+00', 64, 3),
	(173, '2026-10-02', 3, 51.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T2', NULL, '2026-10-27 18:18:20.637884+00', 64, 3),
	(174, '2026-10-04', 3, 42.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T2', NULL, '2026-10-27 18:18:20.639629+00', 64, 3),
	(175, '2026-10-06', 3, 21.7000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T2', NULL, '2026-10-27 18:18:20.64149+00', 64, 3),
	(176, '2026-10-07', 3, 21.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T2', NULL, '2026-10-27 18:18:20.64771+00', 64, 3),
	(177, '2026-10-09', 3, 28.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T2', NULL, '2026-10-27 18:18:20.650688+00', 64, 3),
	(178, '2026-10-12', 3, 29.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T2', NULL, '2026-10-27 18:18:20.655028+00', 64, 3),
	(179, '2026-10-15', 3, 31.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T2', NULL, '2026-10-27 18:18:20.65896+00', 64, 3),
	(180, '2026-09-22', 6, 1.8000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T2', NULL, '2026-10-27 18:18:20.661864+00', 64, 3),
	(181, '2026-09-22', 9, 7.3650, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T2', NULL, '2026-10-27 18:18:20.667894+00', 64, 3),
	(182, '2026-09-29', 11, 9.9650, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T2', NULL, '2026-10-27 18:18:20.671064+00', 64, 3),
	(183, '2026-09-30', 11, 11.1980, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T2', NULL, '2026-10-27 18:18:20.673095+00', 64, 3),
	(184, '2026-09-19', 14, 2.2000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T2', NULL, '2026-10-27 18:18:20.675215+00', 64, 3),
	(185, '2026-09-29', 14, 0.6200, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T2', NULL, '2026-10-27 18:18:20.677319+00', 64, 3),
	(186, '2026-09-25', 4, 5.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T2', NULL, '2026-10-27 18:18:20.679242+00', 43, 3),
	(187, '2026-09-26', 4, 5.6000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T2', NULL, '2026-10-27 18:18:20.680795+00', 43, 3),
	(188, '2026-09-27', 4, 4.2000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T2', NULL, '2026-10-27 18:18:20.682288+00', 43, 3),
	(189, '2026-09-29', 4, 10.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T2', NULL, '2026-10-27 18:18:20.683723+00', 43, 3),
	(190, '2026-10-02', 4, 10.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T2', NULL, '2026-10-27 18:18:20.685227+00', 43, 3),
	(191, '2026-10-04', 4, 10.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T2', NULL, '2026-10-27 18:18:20.68671+00', 43, 3),
	(192, '2026-10-06', 4, 10.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T2', NULL, '2026-10-27 18:18:20.694026+00', 43, 3),
	(193, '2026-10-08', 4, 10.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T2', NULL, '2026-10-27 18:18:20.69591+00', 43, 3),
	(194, '2026-10-11', 4, 11.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T2', NULL, '2026-10-27 18:18:20.697834+00', 43, 3),
	(195, '2026-10-12', 4, 0.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T2', NULL, '2026-10-27 18:18:20.7016+00', 43, 3),
	(196, '2026-09-19', 8, 1.4600, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T2', NULL, '2026-10-27 18:18:20.707698+00', 43, 3),
	(197, '2026-09-29', 8, 1.3700, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T2', NULL, '2026-10-27 18:18:20.711133+00', 43, 3),
	(198, '2026-09-22', 20, 24.1350, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T2', NULL, '2026-10-27 18:18:20.714623+00', 43, 3),
	(199, '2026-10-19', 6, 0.4200, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-stairs-T2', NULL, '2026-10-27 18:18:20.717326+00', 75, 3),
	(200, '2026-10-27', 7, 0.6000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-stairs-T2', NULL, '2026-10-27 18:18:20.719271+00', 75, 3),
	(201, '2026-10-27', 9, 1.3000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-stairs-T2', NULL, '2026-10-27 18:18:20.721052+00', 75, 3),
	(202, '2026-10-27', 14, 2.2000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-stairs-T2', NULL, '2026-10-27 18:18:20.723366+00', 75, 3),
	(203, '2026-09-29', 8, 0.7900, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T3', NULL, '2026-10-27 18:18:20.72502+00', 54, 4),
	(204, '2026-10-14', 8, 1.1860, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T3', NULL, '2026-10-27 18:18:20.726497+00', 54, 4),
	(205, '2026-09-22', 9, 1.0300, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T3', NULL, '2026-10-27 18:18:20.728036+00', 54, 4),
	(206, '2026-10-13', 11, 20.8900, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T3', NULL, '2026-10-27 18:18:20.729384+00', 54, 4),
	(207, '2026-10-14', 11, 20.9100, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T3', NULL, '2026-10-27 18:18:20.730958+00', 54, 4),
	(208, '2026-10-17', 11, 10.8100, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T3', NULL, '2026-10-27 18:18:20.73215+00', 54, 4),
	(209, '2026-10-14', 14, 3.8700, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T3', NULL, '2026-10-27 18:18:20.733931+00', 54, 4),
	(210, '2026-10-27', 20, 1.2400, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T3', NULL, '2026-10-27 18:18:20.735933+00', 54, 4),
	(211, '2026-10-18', 3, 32.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T3', NULL, '2026-10-27 18:18:20.738602+00', 65, 4),
	(212, '2026-10-20', 3, 29.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T3', NULL, '2026-10-27 18:18:20.740215+00', 65, 4),
	(213, '2026-10-21', 3, 18.7000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T3', NULL, '2026-10-27 18:18:20.742088+00', 65, 4),
	(214, '2026-10-23', 3, 22.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T3', NULL, '2026-10-27 18:18:20.743829+00', 65, 4),
	(215, '2026-10-26', 3, 29.2000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T3', NULL, '2026-10-27 18:18:20.746024+00', 65, 4),
	(216, '2026-10-14', 6, 1.2000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T3', NULL, '2026-10-27 18:18:20.749758+00', 65, 4),
	(217, '2026-10-14', 9, 4.5690, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T3', NULL, '2026-10-27 18:18:20.752505+00', 65, 4),
	(218, '2026-10-16', 11, 16.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T3', NULL, '2026-10-27 18:18:20.755336+00', 65, 4),
	(219, '2026-10-14', 14, 1.1400, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T3', NULL, '2026-10-27 18:18:20.757955+00', 65, 4),
	(220, '2026-10-12', 4, 2.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T3', NULL, '2026-10-27 18:18:20.7598+00', 44, 4),
	(221, '2026-10-14', 4, 7.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T3', NULL, '2026-10-27 18:18:20.762289+00', 44, 4),
	(222, '2026-10-16', 4, 6.5000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T3', NULL, '2026-10-27 18:18:20.764455+00', 44, 4),
	(223, '2026-10-20', 4, 7.0000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T3', NULL, '2026-10-27 18:18:20.767171+00', 44, 4),
	(224, '2026-10-23', 4, 7.2000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T3', NULL, '2026-10-27 18:18:20.768963+00', 44, 4),
	(225, '2026-10-26', 4, 7.2000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T3', NULL, '2026-10-27 18:18:20.771031+00', 44, 4),
	(226, '2026-09-29', 8, 2.8200, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T3', NULL, '2026-10-27 18:18:20.772762+00', 44, 4),
	(227, '2026-09-25', 20, 25.1480, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T3', NULL, '2026-10-27 18:18:20.774515+00', 44, 4),
	(228, '2026-10-19', 6, 0.4200, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-stairs-T3', NULL, '2026-10-27 18:18:20.776312+00', 76, 4),
	(229, '2026-10-27', 7, 0.6000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-stairs-T3', NULL, '2026-10-27 18:18:20.778403+00', 76, 4),
	(230, '2026-10-27', 9, 1.4100, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-stairs-T3', NULL, '2026-10-27 18:18:20.780799+00', 76, 4),
	(231, '2026-10-13', 8, 1.9900, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T4', NULL, '2026-10-27 18:18:20.783021+00', 55, 5),
	(232, '2026-10-13', 9, 0.9900, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T4', NULL, '2026-10-27 18:18:20.784947+00', 55, 5),
	(233, '2026-10-17', 11, 3.4300, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T4', NULL, '2026-10-27 18:18:20.786456+00', 55, 5),
	(234, '2026-10-17', 14, 3.8000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T4', NULL, '2026-10-27 18:18:20.788072+00', 55, 5),
	(235, '2026-10-27', 20, 1.2400, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-floors-T4', NULL, '2026-10-27 18:18:20.789467+00', 55, 5),
	(236, '2026-10-13', 6, 2.8000, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T4', NULL, '2026-10-27 18:18:20.841448+00', 66, 5),
	(237, '2026-10-13', 9, 4.5690, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T4', NULL, '2026-10-27 18:18:20.846503+00', 66, 5),
	(238, '2026-10-16', 11, 4.7400, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T4', NULL, '2026-10-27 18:18:20.850234+00', 66, 5),
	(239, '2026-10-17', 14, 1.1900, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-walls-kj1-T4', NULL, '2026-10-27 18:18:20.856452+00', 66, 5),
	(240, '2026-10-13', 8, 2.8200, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T4', NULL, '2026-10-27 18:18:20.858792+00', 45, 5),
	(241, '2026-10-26', 20, 18.5490, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T4', NULL, '2026-10-27 18:18:20.861712+00', 45, 5),
	(242, '2026-10-27', 20, 6.9050, NULL, NULL, NULL, NULL, false, 'prihody', 'Лист «приходы»: 3.2-columns-T4', NULL, '2026-10-27 18:18:20.863512+00', 45, 5);


--
-- Data for Name: issues; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.issues VALUES
	(17, '2026-07-31', 1, 5.0000, 7, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.208822+00'),
	(18, '2026-08-31', 1, 1.2000, 7, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.217296+00'),
	(19, '2026-07-31', 3, 80.1000, 8, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.222532+00'),
	(20, '2026-08-31', 3, 20.3000, 8, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.227261+00'),
	(21, '2026-07-31', 5, 5.6000, 8, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.233474+00'),
	(22, '2026-08-31', 5, 2.3200, 8, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.23696+00'),
	(25, '2026-07-31', 1, 166.7000, 9, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.253502+00'),
	(26, '2026-08-31', 1, 51.1700, 9, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.256352+00'),
	(27, '2026-08-31', 4, 1118.2000, 10, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.261974+00'),
	(28, '2026-09-30', 4, 480.4600, 10, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.269665+00'),
	(29, '2026-08-31', 5, 148.0000, 10, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.273351+00'),
	(30, '2026-09-30', 5, 66.7000, 10, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.279446+00'),
	(31, '2026-08-31', 4, 25.4100, 41, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.284315+00'),
	(32, '2026-09-30', 4, 22.2700, 41, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.29013+00'),
	(34, '2026-08-31', 5, 8.8400, 41, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.295895+00'),
	(35, '2026-09-30', 5, 9.9200, 41, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.299811+00'),
	(37, '2026-09-30', 4, 524.2700, 51, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.314039+00'),
	(39, '2026-09-30', 5, 67.9000, 51, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.32364+00'),
	(41, '2026-08-31', 4, 131.5000, 61, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.335132+00'),
	(42, '2026-09-30', 4, 165.2000, 61, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.337657+00'),
	(43, '2026-08-31', 5, 13.2000, 61, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.340325+00'),
	(44, '2026-09-30', 5, 19.7100, 61, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.343106+00'),
	(47, '2026-08-31', 3, 15.8000, 25, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.351613+00'),
	(48, '2026-08-31', 5, 2.0000, 25, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход яруса не разнесён по конструктивам.', NULL, '2026-10-27 18:18:20.354097+00'),
	(49, '2026-10-31', 3, 8.4000, 37, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход этажа не разнесён по конструктивам.', 5, '2026-10-28 13:59:49.653296+00'),
	(50, '2026-10-31', 5, 0.9700, 37, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход этажа не разнесён по конструктивам.', 5, '2026-10-28 13:59:49.653296+00'),
	(51, '2026-10-31', 4, 77.8500, 42, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход этажа не разнесён по конструктивам.', 5, '2026-10-28 13:59:49.653296+00'),
	(52, '2026-10-31', 5, 30.0900, 42, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход этажа не разнесён по конструктивам.', 5, '2026-10-28 13:59:49.653296+00'),
	(53, '2026-10-31', 4, 530.8700, 52, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход этажа не разнесён по конструктивам.', 5, '2026-10-28 13:59:49.653296+00'),
	(54, '2026-10-31', 5, 68.2500, 52, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход этажа не разнесён по конструктивам.', 5, '2026-10-28 13:59:49.653296+00'),
	(55, '2026-10-31', 3, 277.8000, 63, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход этажа не разнесён по конструктивам.', 5, '2026-10-28 13:59:49.653296+00'),
	(56, '2026-10-31', 5, 27.3300, 63, NULL, 'КС-6а ДС5', 'ks6a', 'Списание по процентовке: приход этажа не разнесён по конструктивам.', 5, '2026-10-28 13:59:49.653296+00');


--
-- Data for Name: materials; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.materials VALUES
	(1, 'CONCRETE_B7_5', 'Бетон В7,5', 'concrete', 'м3', 'В7,5', NULL, NULL, false, NULL),
	(2, 'CONCRETE_B15', 'Бетон В15', 'concrete', 'м3', 'В15', NULL, NULL, false, NULL),
	(3, 'CONCRETE_B25', 'Бетон В25', 'concrete', 'м3', 'В25', NULL, NULL, false, NULL),
	(4, 'CONCRETE_B30', 'Бетон В30', 'concrete', 'м3', 'В30', NULL, NULL, false, NULL),
	(5, 'REBAR', 'Арматура в ассортименте', 'rebar', 'т', NULL, NULL, NULL, true, NULL),
	(6, 'REBAR_8_A240', 'Арматура ⌀8 А240', 'rebar', 'т', NULL, 8, 'А240', false, 5),
	(7, 'REBAR_8_A500', 'Арматура ⌀8 А500', 'rebar', 'т', NULL, 8, 'А500', false, 5),
	(8, 'REBAR_10_A240', 'Арматура ⌀10 А240', 'rebar', 'т', NULL, 10, 'А240', false, 5),
	(9, 'REBAR_10_A500', 'Арматура ⌀10 А500', 'rebar', 'т', NULL, 10, 'А500', false, 5),
	(10, 'REBAR_12_A240', 'Арматура ⌀12 А240', 'rebar', 'т', NULL, 12, 'А240', false, 5),
	(11, 'REBAR_12_A500', 'Арматура ⌀12 А500', 'rebar', 'т', NULL, 12, 'А500', false, 5),
	(12, 'REBAR_14_A240', 'Арматура ⌀14 А240', 'rebar', 'т', NULL, 14, 'А240', false, 5),
	(13, 'REBAR_14_A500', 'Арматура ⌀14 А500', 'rebar', 'т', NULL, 14, 'А500', false, 5),
	(14, 'REBAR_16_A500', 'Арматура ⌀16 А500', 'rebar', 'т', NULL, 16, 'А500', false, 5),
	(15, 'REBAR_18_A500', 'Арматура ⌀18 А500', 'rebar', 'т', NULL, 18, 'А500', false, 5),
	(16, 'REBAR_20_A500', 'Арматура ⌀20 А500', 'rebar', 'т', NULL, 20, 'А500', false, 5),
	(17, 'REBAR_22_A500', 'Арматура ⌀22 А500', 'rebar', 'т', NULL, 22, 'А500', false, 5),
	(18, 'REBAR_25_A500', 'Арматура ⌀25 А500', 'rebar', 'т', NULL, 25, 'А500', false, 5),
	(19, 'REBAR_28_A500', 'Арматура ⌀28 А500', 'rebar', 'т', NULL, 28, 'А500', false, 5),
	(20, 'REBAR_32_A500', 'Арматура ⌀32 А500', 'rebar', 'т', NULL, 32, 'А500', false, 5),
	(21, 'REBAR_36_A500', 'Арматура ⌀36 А500', 'rebar', 'т', NULL, 36, 'А500', false, 5);


--
-- Data for Name: norms; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.norms VALUES
	(3, 'concrete', NULL, NULL, 1.0500, 'ресурсная', 'Отношение объёма закупки к конструктивному: плита 1736/(1580+73), колонны 854,4/813,75, перекрытия 5067/4826.'),
	(4, 'rebar', NULL, NULL, 1.1000, 'ресурсная', 'Указано в ресурсной прямым текстом: «Стоимость арматуры (Красх = 1,1)».');


--
-- Data for Name: pours; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: prices; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.prices VALUES
	(27, 1, 'contract', 7381.00, 'ДС5'),
	(28, 3, 'contract', 8258.00, 'ДС5'),
	(29, 5, 'contract', 60905.00, 'ДС5'),
	(30, 4, 'contract', 8605.00, 'ДС5'),
	(31, 2, 'contract', 7739.00, 'ДС5'),
	(32, 1, 'cost', 6710.00, 'ресурсная'),
	(33, 3, 'cost', 7508.00, 'ресурсная'),
	(34, 5, 'cost', 54000.00, 'ресурсная'),
	(35, 6, 'cost', 54000.00, 'ресурсная'),
	(36, 7, 'cost', 54000.00, 'ресурсная'),
	(37, 8, 'cost', 54000.00, 'ресурсная'),
	(38, 9, 'cost', 54000.00, 'ресурсная'),
	(39, 10, 'cost', 54000.00, 'ресурсная'),
	(40, 11, 'cost', 54000.00, 'ресурсная'),
	(41, 12, 'cost', 54000.00, 'ресурсная'),
	(42, 13, 'cost', 54000.00, 'ресурсная'),
	(43, 14, 'cost', 54000.00, 'ресурсная'),
	(44, 15, 'cost', 54000.00, 'ресурсная'),
	(45, 16, 'cost', 54000.00, 'ресурсная'),
	(46, 17, 'cost', 54000.00, 'ресурсная'),
	(47, 18, 'cost', 54000.00, 'ресурсная'),
	(48, 19, 'cost', 54000.00, 'ресурсная'),
	(49, 20, 'cost', 54000.00, 'ресурсная'),
	(50, 21, 'cost', 54000.00, 'ресурсная'),
	(51, 4, 'cost', 7823.00, 'ресурсная'),
	(52, 2, 'cost', 7035.00, 'ресурсная');


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.roles VALUES
	('admin', 'Администратор', 'всё, включая учётные записи и роли', '{control,dashboard,deliveries,pours,tiers,closings,balance,structures,revisions,export,users}', '{deliveries,allocate,pours,closings,baselines}', 'control', true, 10),
	('manager', 'Руководитель проекта', 'контроль защиты объёмов, сметы и прогноза; без ввода', '{control,dashboard,deliveries,pours,tiers,closings,balance,structures,revisions,export}', '{}', 'control', true, 20),
	('estimator', 'Сметчик', 'процентовка, базы, любой ввод', '{control,dashboard,deliveries,pours,tiers,closings,balance,structures,revisions,export}', '{deliveries,allocate,pours,closings,baselines}', 'dashboard', true, 30),
	('foreman', 'Прораб', 'приход, разнесение по конструкциям, выполнение, акты монтажа', '{deliveries,pours,tiers,balance}', '{deliveries,allocate,pours}', 'deliveries', true, 40),
	('supply', 'Снабжение', 'приход по ТТН и склад', '{deliveries,tiers,balance,export}', '{deliveries}', 'deliveries', true, 50),
	('viewer', 'Наблюдатель', 'только просмотр', '{control,dashboard,deliveries,pours,tiers,closings,balance,structures,revisions,export}', '{}', 'control', true, 60);


--
-- Data for Name: sessions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: structures; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.structures VALUES
	(1, NULL, 'ЛПК', 'Лабораторно-производственный корпус', 'object', NULL, NULL, 0, NULL),
	(2, 1, '1.1', 'Фундамент башенного крана', 'section', NULL, NULL, 1, NULL),
	(3, 1, '3.1', 'Фундаментная плита ЛПК', 'section', NULL, NULL, 2, NULL),
	(4, 1, '3.2', 'Несущие монолитные конструкции ЛПК', 'section', NULL, NULL, 3, NULL),
	(5, 1, '3.3', 'Монолитные приямки', 'section', NULL, NULL, 4, NULL),
	(6, 1, '4.2', 'Кровля ЛПК', 'section', NULL, NULL, 5, NULL),
	(7, 2, '1.1-prep', 'Бетонная подготовка фундамента БК', 'prep', NULL, NULL, 6, 1),
	(8, 2, '1.1-slab', 'Фундаментная плита БК', 'slab', NULL, NULL, 7, 1),
	(37, 2, '1.1-well', 'Колодец вокруг башни БК', 'pit', NULL, NULL, 8, 1),
	(9, 3, '3.1-prep', 'Бетонная подготовка основания плиты ЛПК', 'prep', NULL, NULL, 9, 1),
	(10, 3, '3.1-slab', 'Плита ЛПК (основная + фундаменты ЛК и ЛШ)', 'slab', NULL, NULL, 10, 1),
	(11, 4, '3.2-columns', 'Колонны ЛПК', 'columns', NULL, NULL, 11, NULL),
	(41, 11, '3.2-columns-KJ0', 'Колонны подземной части', 'columns', NULL, NULL, 12, 1),
	(42, 11, '3.2-columns-T1', 'Колонны на отм. −0,080', 'columns', '-0,080', NULL, 13, 2),
	(43, 11, '3.2-columns-T2', 'Колонны на отм. +5,920', 'columns', '+5,920', NULL, 14, 3),
	(44, 11, '3.2-columns-T3', 'Колонны на отм. +11,920', 'columns', '+11,920', NULL, 15, 4),
	(45, 11, '3.2-columns-T4', 'Колонны на отм. +16,420', 'columns', '+16,420', NULL, 16, 5),
	(46, 11, '3.2-columns-T5', 'Колонны на отм. +22,420', 'columns', '+22,420', NULL, 17, 6),
	(47, 11, '3.2-columns-T6', 'Колонны на отм. +28,420', 'columns', '+28,420', NULL, 18, 7),
	(48, 11, '3.2-columns-T7', 'Колонны на отм. +34,420', 'columns', '+34,420', NULL, 19, 8),
	(49, 11, '3.2-columns-T8', 'Колонны на отм. +38,920', 'columns', '+38,920', NULL, 20, 9),
	(12, 4, '3.2-floors', 'Перекрытия ЛПК', 'floor', NULL, NULL, 21, NULL),
	(51, 12, '3.2-floors-KJ0', 'Перекрытие на отм. −0,100', 'floor', '-0,100', NULL, 22, 1),
	(52, 12, '3.2-floors-T1', 'Плита перекрытия на отм. +5,920', 'floor', '+5,920', NULL, 23, 2),
	(53, 12, '3.2-floors-T2', 'Плита перекрытия на отм. +11,920', 'floor', '+11,920', NULL, 24, 3),
	(54, 12, '3.2-floors-T3', 'Плита перекрытия на отм. +16,420', 'floor', '+16,420', NULL, 25, 4),
	(55, 12, '3.2-floors-T4', 'Плита перекрытия на отм. +22,420', 'floor', '+22,420', NULL, 26, 5),
	(56, 12, '3.2-floors-T5', 'Плита перекрытия на отм. +28,420', 'floor', '+28,420', NULL, 27, 6),
	(57, 12, '3.2-floors-T6', 'Плита перекрытия на отм. +34,420', 'floor', '+34,420', NULL, 28, 7),
	(58, 12, '3.2-floors-T7', 'Плита перекрытия на отм. +38,920', 'floor', '+38,920', NULL, 29, 8),
	(59, 12, '3.2-floors-T8', 'Плита покрытия на отм. +44,920', 'floor', '+44,920', NULL, 30, 9),
	(22, 4, '3.2-walls', 'Стены ЛК и ЛШ ЛПК', 'wall', NULL, NULL, 31, NULL),
	(61, 22, '3.2-walls-kj0', 'Стены ЛК и ЛШ, КЖ0 (В30)', 'wall', NULL, NULL, 32, 1),
	(62, 22, '3.2-walls-kj1', 'Стены ЛК и ЛШ, КЖ1 (В25)', 'wall', NULL, NULL, 33, NULL),
	(63, 62, '3.2-walls-kj1-T1', 'Стены на отм. −0,080', 'wall', '-0,080', NULL, 34, 2),
	(64, 62, '3.2-walls-kj1-T2', 'Стены на отм. +5,920', 'wall', '+5,920', NULL, 35, 3),
	(65, 62, '3.2-walls-kj1-T3', 'Стены на отм. +11,920', 'wall', '+11,920', NULL, 36, 4),
	(66, 62, '3.2-walls-kj1-T4', 'Стены на отм. +16,420', 'wall', '+16,420', NULL, 37, 5),
	(67, 62, '3.2-walls-kj1-T5', 'Стены на отм. +22,420', 'wall', '+22,420', NULL, 38, 6),
	(68, 62, '3.2-walls-kj1-T6', 'Стены на отм. +28,420', 'wall', '+28,420', NULL, 39, 7),
	(23, 4, '3.2-stairs', 'Лестничные марши и площадки ЛПК', 'stairs', NULL, NULL, 43, NULL),
	(24, 5, '3.3-prep', 'Бетонная подготовка приямков', 'prep', NULL, NULL, 53, 1),
	(25, 5, '3.3-body', 'Приямки ворот и ввода коммуникаций', 'pit', NULL, NULL, 54, 1),
	(26, 6, '4.2-screed', 'Бетонная стяжка кровли', 'other', NULL, NULL, 55, 10),
	(69, 62, '3.2-walls-kj1-T7', 'Стены на отм. +34,420', 'wall', '+34,420', NULL, 40, 8),
	(70, 62, '3.2-walls-kj1-T8', 'Стены на отм. +38,920', 'wall', '+38,920', NULL, 41, 9),
	(71, 62, '3.2-walls-kj1-T9', 'Стены на отм. +44,920', 'wall', '+44,920', NULL, 42, 10),
	(73, 23, '3.2-stairs-KJ0', 'Лестницы КЖ0, −3,000…0,000', 'stairs', NULL, NULL, 44, 1),
	(74, 23, '3.2-stairs-T1', 'Лестницы 1 этажа', 'stairs', NULL, NULL, 45, 2),
	(75, 23, '3.2-stairs-T2', 'Лестницы 2 этажа', 'stairs', NULL, NULL, 46, 3),
	(76, 23, '3.2-stairs-T3', 'Лестницы 3 этажа', 'stairs', NULL, NULL, 47, 4),
	(77, 23, '3.2-stairs-T4', 'Лестницы 4 этажа', 'stairs', NULL, NULL, 48, 5),
	(78, 23, '3.2-stairs-T5', 'Лестницы 5 этажа', 'stairs', NULL, NULL, 49, 6),
	(79, 23, '3.2-stairs-T6', 'Лестницы 6 этажа', 'stairs', NULL, NULL, 50, 7),
	(80, 23, '3.2-stairs-T7', 'Лестницы 7 этажа', 'stairs', NULL, NULL, 51, 8),
	(81, 23, '3.2-stairs-T8', 'Лестницы 8 этажа', 'stairs', NULL, NULL, 52, 9);


--
-- Data for Name: tiers; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.tiers VALUES
	(1, 'KJ0', 'КЖ0 · подземная часть и фундамент БК', 'КЖ0', NULL, '0,000', true, 1),
	(2, 'T1', 'КЖ1 · от −0,080 до +5,920', 'КЖ1', '-0,080', '+5,920', true, 2),
	(3, 'T2', 'КЖ1 · от +5,920 до +11,920', 'КЖ1', '+5,920', '+11,920', false, 3),
	(4, 'T3', 'КЖ1 · от +11,920 до +16,420', 'КЖ1', '+11,920', '+16,420', false, 4),
	(5, 'T4', 'КЖ1 · от +16,420 до +22,420', 'КЖ1', '+16,420', '+22,420', false, 5),
	(6, 'T5', 'КЖ1 · от +22,420 до +28,420', 'КЖ1', '+22,420', '+28,420', false, 6),
	(7, 'T6', 'КЖ1 · от +28,420 до +34,420', 'КЖ1', '+28,420', '+34,420', false, 7),
	(8, 'T7', 'КЖ1 · от +34,420 до +38,920', 'КЖ1', '+34,420', '+38,920', false, 8),
	(9, 'T8', 'КЖ1 · от +38,920 до +44,920', 'КЖ1', '+38,920', '+44,920', false, 9),
	(10, 'T9', 'КЖ1 · от +44,920 и выше (над покрытием)', 'КЖ1', '+44,920', NULL, false, 10);


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.users VALUES
	(1, 'user1', 'Пользователь 1', 'foreman', '!fixture', true, '2026-09-09 06:45:50.438744+00'),
	(2, 'user2', 'Пользователь 2', 'supply', '!fixture', true, '2026-09-09 06:45:50.448199+00'),
	(3, 'user3', 'Пользователь 3', 'estimator', '!fixture', true, '2026-09-09 06:45:50.45142+00'),
	(4, 'user4', 'Пользователь 4', 'viewer', '!fixture', true, '2026-09-09 06:45:50.453686+00'),
	(6, 'user6', 'Пользователь 6', 'manager', '!fixture', true, '2026-10-27 18:41:54.925135+00'),
	(5, 'user5', 'Пользователь 5', 'admin', '!fixture', true, '2026-10-27 18:41:54.916966+00'),
	(11, 'user11', 'Пользователь 11', 'admin', '!fixture', true, '2026-10-28 08:05:50.753955+00'),
	(12, 'user12', 'Пользователь 12', 'manager', '!fixture', true, '2026-10-28 08:29:36.101187+00');


--
-- Name: __drizzle_migrations_id_seq; Type: SEQUENCE SET; Schema: drizzle; Owner: -
--

SELECT pg_catalog.setval('drizzle.__drizzle_migrations_id_seq', 5, true);


--
-- Name: audit_log_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.audit_log_id_seq', 6, true);


--
-- Name: baselines_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.baselines_id_seq', 307, true);


--
-- Name: closings_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.closings_id_seq', 40, true);


--
-- Name: deliveries_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.deliveries_id_seq', 243, true);


--
-- Name: issues_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.issues_id_seq', 56, true);


--
-- Name: materials_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.materials_id_seq', 42, true);


--
-- Name: norms_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.norms_id_seq', 4, true);


--
-- Name: pours_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.pours_id_seq', 10, true);


--
-- Name: prices_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.prices_id_seq', 52, true);


--
-- Name: sessions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.sessions_id_seq', 30, true);


--
-- Name: structures_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.structures_id_seq', 84, true);


--
-- Name: tiers_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.tiers_id_seq', 10, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.users_id_seq', 12, true);


--
-- Name: __drizzle_migrations __drizzle_migrations_pkey; Type: CONSTRAINT; Schema: drizzle; Owner: -
--

ALTER TABLE ONLY drizzle.__drizzle_migrations
    ADD CONSTRAINT __drizzle_migrations_pkey PRIMARY KEY (id);


--
-- Name: audit_log audit_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT audit_log_pkey PRIMARY KEY (id);


--
-- Name: baselines baselines_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.baselines
    ADD CONSTRAINT baselines_pkey PRIMARY KEY (id);


--
-- Name: closings closings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.closings
    ADD CONSTRAINT closings_pkey PRIMARY KEY (id);


--
-- Name: deliveries deliveries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveries
    ADD CONSTRAINT deliveries_pkey PRIMARY KEY (id);


--
-- Name: issues issues_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.issues
    ADD CONSTRAINT issues_pkey PRIMARY KEY (id);


--
-- Name: materials materials_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.materials
    ADD CONSTRAINT materials_pkey PRIMARY KEY (id);


--
-- Name: norms norms_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.norms
    ADD CONSTRAINT norms_pkey PRIMARY KEY (id);


--
-- Name: pours pours_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pours
    ADD CONSTRAINT pours_pkey PRIMARY KEY (id);


--
-- Name: prices prices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prices
    ADD CONSTRAINT prices_pkey PRIMARY KEY (id);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (code);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);


--
-- Name: structures structures_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.structures
    ADD CONSTRAINT structures_pkey PRIMARY KEY (id);


--
-- Name: tiers tiers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tiers
    ADD CONSTRAINT tiers_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: audit_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_created_idx ON public.audit_log USING btree (created_at);


--
-- Name: baselines_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX baselines_key ON public.baselines USING btree (structure_id, material_id, source, revision);


--
-- Name: baselines_tier_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX baselines_tier_key ON public.baselines USING btree (tier_id, material_id, source, revision) WHERE (structure_id IS NULL);


--
-- Name: closings_period_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX closings_period_idx ON public.closings USING btree (period);


--
-- Name: closings_structure_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX closings_structure_idx ON public.closings USING btree (structure_id);


--
-- Name: deliveries_material_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX deliveries_material_date_idx ON public.deliveries USING btree (material_id, date);


--
-- Name: deliveries_pour_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX deliveries_pour_idx ON public.deliveries USING btree (pour_id);


--
-- Name: deliveries_structure_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX deliveries_structure_idx ON public.deliveries USING btree (structure_id);


--
-- Name: deliveries_tier_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX deliveries_tier_idx ON public.deliveries USING btree (tier_id);


--
-- Name: issues_material_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX issues_material_date_idx ON public.issues USING btree (material_id, date);


--
-- Name: issues_structure_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX issues_structure_idx ON public.issues USING btree (structure_id);


--
-- Name: materials_code_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX materials_code_key ON public.materials USING btree (code);


--
-- Name: pours_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pours_date_idx ON public.pours USING btree (poured_at);


--
-- Name: pours_structure_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pours_structure_idx ON public.pours USING btree (structure_id);


--
-- Name: prices_material_layer_revision_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX prices_material_layer_revision_key ON public.prices USING btree (material_id, layer, revision);


--
-- Name: sessions_token_hash_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX sessions_token_hash_key ON public.sessions USING btree (token_hash);


--
-- Name: sessions_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sessions_user_idx ON public.sessions USING btree (user_id);


--
-- Name: structures_code_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX structures_code_key ON public.structures USING btree (code);


--
-- Name: structures_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX structures_parent_idx ON public.structures USING btree (parent_id);


--
-- Name: structures_tier_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX structures_tier_idx ON public.structures USING btree (tier_id);


--
-- Name: tiers_code_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX tiers_code_key ON public.tiers USING btree (code);


--
-- Name: users_login_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_login_key ON public.users USING btree (login);


--
-- Name: audit_log audit_log_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT audit_log_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: baselines baselines_material_id_materials_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.baselines
    ADD CONSTRAINT baselines_material_id_materials_id_fk FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE CASCADE;


--
-- Name: baselines baselines_structure_id_structures_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.baselines
    ADD CONSTRAINT baselines_structure_id_structures_id_fk FOREIGN KEY (structure_id) REFERENCES public.structures(id) ON DELETE CASCADE;


--
-- Name: baselines baselines_tier_id_tiers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.baselines
    ADD CONSTRAINT baselines_tier_id_tiers_id_fk FOREIGN KEY (tier_id) REFERENCES public.tiers(id) ON DELETE CASCADE;


--
-- Name: closings closings_created_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.closings
    ADD CONSTRAINT closings_created_by_users_id_fk FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: closings closings_material_id_materials_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.closings
    ADD CONSTRAINT closings_material_id_materials_id_fk FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE RESTRICT;


--
-- Name: closings closings_structure_id_structures_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.closings
    ADD CONSTRAINT closings_structure_id_structures_id_fk FOREIGN KEY (structure_id) REFERENCES public.structures(id) ON DELETE RESTRICT;


--
-- Name: deliveries deliveries_created_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveries
    ADD CONSTRAINT deliveries_created_by_users_id_fk FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: deliveries deliveries_material_id_materials_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveries
    ADD CONSTRAINT deliveries_material_id_materials_id_fk FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE RESTRICT;


--
-- Name: deliveries deliveries_pour_id_pours_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveries
    ADD CONSTRAINT deliveries_pour_id_pours_id_fk FOREIGN KEY (pour_id) REFERENCES public.pours(id) ON DELETE SET NULL;


--
-- Name: deliveries deliveries_structure_id_structures_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveries
    ADD CONSTRAINT deliveries_structure_id_structures_id_fk FOREIGN KEY (structure_id) REFERENCES public.structures(id) ON DELETE RESTRICT;


--
-- Name: deliveries deliveries_tier_id_tiers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deliveries
    ADD CONSTRAINT deliveries_tier_id_tiers_id_fk FOREIGN KEY (tier_id) REFERENCES public.tiers(id) ON DELETE RESTRICT;


--
-- Name: issues issues_created_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.issues
    ADD CONSTRAINT issues_created_by_users_id_fk FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: issues issues_material_id_materials_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.issues
    ADD CONSTRAINT issues_material_id_materials_id_fk FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE RESTRICT;


--
-- Name: issues issues_pour_id_pours_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.issues
    ADD CONSTRAINT issues_pour_id_pours_id_fk FOREIGN KEY (pour_id) REFERENCES public.pours(id) ON DELETE SET NULL;


--
-- Name: issues issues_structure_id_structures_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.issues
    ADD CONSTRAINT issues_structure_id_structures_id_fk FOREIGN KEY (structure_id) REFERENCES public.structures(id) ON DELETE RESTRICT;


--
-- Name: materials materials_aggregate_id_materials_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.materials
    ADD CONSTRAINT materials_aggregate_id_materials_id_fk FOREIGN KEY (aggregate_id) REFERENCES public.materials(id) ON DELETE SET NULL;


--
-- Name: norms norms_structure_id_structures_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.norms
    ADD CONSTRAINT norms_structure_id_structures_id_fk FOREIGN KEY (structure_id) REFERENCES public.structures(id) ON DELETE CASCADE;


--
-- Name: pours pours_concrete_material_id_materials_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pours
    ADD CONSTRAINT pours_concrete_material_id_materials_id_fk FOREIGN KEY (concrete_material_id) REFERENCES public.materials(id) ON DELETE RESTRICT;


--
-- Name: pours pours_created_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pours
    ADD CONSTRAINT pours_created_by_users_id_fk FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: pours pours_structure_id_structures_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pours
    ADD CONSTRAINT pours_structure_id_structures_id_fk FOREIGN KEY (structure_id) REFERENCES public.structures(id) ON DELETE RESTRICT;


--
-- Name: prices prices_material_id_materials_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prices
    ADD CONSTRAINT prices_material_id_materials_id_fk FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE CASCADE;


--
-- Name: sessions sessions_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: structures structures_parent_id_structures_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.structures
    ADD CONSTRAINT structures_parent_id_structures_id_fk FOREIGN KEY (parent_id) REFERENCES public.structures(id) ON DELETE CASCADE;


--
-- Name: structures structures_tier_id_tiers_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.structures
    ADD CONSTRAINT structures_tier_id_tiers_id_fk FOREIGN KEY (tier_id) REFERENCES public.tiers(id) ON DELETE SET NULL;


--
-- Name: users users_role_roles_code_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_role_roles_code_fk FOREIGN KEY (role) REFERENCES public.roles(code) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- PostgreSQL database dump complete
--


